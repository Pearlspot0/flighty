import Foundation
import Network

/// Lightweight embedded loopback HTTP/1.1 server built solely on Apple's Network.framework.
/// Serves Flighty's bundled Vite web assets over http://127.0.0.1:<port>/ so ES modules,
/// MapLibre GL v6 Web Workers, and WebGL run natively in WKWebView & LiveContainer with
/// zero third-party frameworks, AND proxies NOAA AviationWeather, RainViewer, OpenSky,
/// and local LAN readsb/dump1090 JSON feeds without WKWebView CORS failures.
final class LocalAssetServer {
    private let webRootURL: URL
    private let queue = DispatchQueue(label: "com.flighty.localserver", qos: .userInitiated)
    private var listener: NWListener?
    private(set) var port: UInt16 = 0
    private var isRunning = false

    private lazy var urlSession: URLSession = {
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 8
        cfg.timeoutIntervalForResource = 12
        return URLSession(configuration: cfg)
    }()

    init(webRootURL: URL) {
        self.webRootURL = webRootURL
    }

    /// Starts the loopback listener on an ephemeral port (or reuses the previous port on restart).
    func start(preferredPort: UInt16 = 0, completion: @escaping (UInt16?) -> Void) {
        queue.async { [weak self] in
            guard let self = self else { return }
            if self.isRunning, self.port > 0 {
                DispatchQueue.main.async { completion(self.port) }
                return
            }

            do {
                let params = NWParameters.tcp
                params.allowLocalEndpointReuse = true

                let nwPort: NWEndpoint.Port = preferredPort > 0
                    ? (NWEndpoint.Port(rawValue: preferredPort) ?? .any)
                    : .any
                params.requiredLocalEndpoint = NWEndpoint.hostPort(
                    host: .ipv4(.loopback),
                    port: nwPort
                )
                let newListener = try NWListener(using: params)

                var didComplete = false
                newListener.stateUpdateHandler = { [weak self] state in
                    guard let self = self else { return }
                    switch state {
                    case .ready:
                        self.isRunning = true
                        let boundPort = newListener.port?.rawValue ?? preferredPort
                        self.port = boundPort
                        if !didComplete {
                            didComplete = true
                            DispatchQueue.main.async { completion(boundPort) }
                        }
                    case .failed, .cancelled:
                        self.isRunning = false
                        if !didComplete {
                            didComplete = true
                            DispatchQueue.main.async { completion(nil) }
                        }
                    default:
                        break
                    }
                }

                newListener.newConnectionHandler = { [weak self] connection in
                    self?.handle(connection: connection)
                }

                self.listener = newListener
                newListener.start(queue: self.queue)
            } catch {
                DispatchQueue.main.async { completion(nil) }
            }
        }
    }

    func restartIfNeeded(completion: @escaping (UInt16?) -> Void) {
        queue.async { [weak self] in
            guard let self = self else { return }
            if self.isRunning, self.port > 0 {
                DispatchQueue.main.async { completion(self.port) }
                return
            }
            let lastPort = self.port
            self.listener?.cancel()
            self.listener = nil
            self.isRunning = false
            self.start(preferredPort: lastPort, completion: completion)
        }
    }

    func stop() {
        queue.async { [weak self] in
            self?.listener?.cancel()
            self?.listener = nil
            self?.isRunning = false
        }
    }

    // MARK: - Connection Handling

    private func handle(connection: NWConnection) {
        connection.start(queue: queue)
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, _, error in
            guard let self = self, let data = data, error == nil,
                  let rawRequest = String(data: data, encoding: .utf8) else {
                connection.cancel()
                return
            }

            let lines = rawRequest.components(separatedBy: "\r\n")
            guard let requestLine = lines.first else {
                connection.cancel()
                return
            }

            let parts = requestLine.split(separator: " ")
            guard parts.count >= 2 else {
                connection.cancel()
                return
            }

            let method = String(parts[0])
            let target = String(parts[1])

            if method == "OPTIONS" {
                self.send(
                    connection: connection,
                    status: "204 No Content",
                    contentType: "text/plain",
                    body: Data()
                )
                return
            }

            // Collect request Authorization header if present (for OpenSky / FR24 / Airframes)
            var authHeader: String?
            for line in lines.dropFirst() {
                if line.lowercased().hasPrefix("authorization:") {
                    authHeader = line.dropFirst("authorization:".count).trimmingCharacters(in: .whitespaces)
                }
            }

            // 1. Built-in Aviation API & LAN readsb Proxy Routes
            if target.hasPrefix("/api/") {
                self.handleProxyRequest(target: target, authHeader: authHeader, connection: connection)
                return
            }

            // 2. Bundled Static Web App Assets
            self.serveStaticAsset(target: target, connection: connection)
        }
    }

    private func handleProxyRequest(target: String, authHeader: String?, connection: NWConnection) {
        var upstreamString: String?
        var gracefulFallback = false

        if target.hasPrefix("/api/adsblol/") {
            let suffix = String(target.dropFirst("/api/adsblol/".count))
            upstreamString = "https://api.adsb.lol/\(suffix)"
            gracefulFallback = true
        } else if target.hasPrefix("/api/airplaneslive/") {
            let suffix = String(target.dropFirst("/api/airplaneslive/".count))
            upstreamString = "https://api.airplanes.live/\(suffix)"
            gracefulFallback = true
        } else if target.hasPrefix("/api/adsbfi/") {
            let suffix = String(target.dropFirst("/api/adsbfi/".count))
            upstreamString = "https://opendata.adsb.fi/\(suffix)"
            gracefulFallback = true
        } else if target.hasPrefix("/api/routes/") {
            let suffix = String(target.dropFirst("/api/routes/".count))
            upstreamString = "https://vrs-standing-data.adsb.lol/routes/\(suffix)"
            gracefulFallback = true
        } else if target.hasPrefix("/api/awc/") {
            let suffix = String(target.dropFirst("/api/awc/".count))
            upstreamString = "https://aviationweather.gov/api/data/\(suffix)"
            gracefulFallback = true
        } else if target.hasPrefix("/api/rainviewer/") {
            let suffix = String(target.dropFirst("/api/rainviewer/".count))
            upstreamString = "https://api.rainviewer.com/\(suffix)"
            gracefulFallback = true
        } else if target.hasPrefix("/api/opensky/") {
            let suffix = String(target.dropFirst("/api/opensky/".count))
            upstreamString = "https://opensky-network.org/api/\(suffix)"
        } else if target.hasPrefix("/api/proxy?"),
                  let comps = URLComponents(string: "http://127.0.0.1\(target)"),
                  let rawDest = comps.queryItems?.first(where: { $0.name == "target" })?.value,
                  rawDest.lowercased().hasPrefix("http://") || rawDest.lowercased().hasPrefix("https://") {
            upstreamString = rawDest
        }

        guard let destStr = upstreamString, let destURL = URL(string: destStr) else {
            send(
                connection: connection,
                status: "400 Bad Request",
                contentType: "application/json",
                body: Data("{\"error\":\"invalid proxy target\"}".utf8)
            )
            return
        }

        var req = URLRequest(url: destURL)
        req.setValue("Flighty/1.0 (iOS Aviation Telemetry)", forHTTPHeaderField: "User-Agent")
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if let auth = authHeader {
            req.setValue(auth, forHTTPHeaderField: "Authorization")
        }

        urlSession.dataTask(with: req) { [weak self] data, response, error in
            guard let self = self else { return }
            let httpStatus = (response as? HTTPURLResponse)?.statusCode ?? 0

            if let error = error {
                if gracefulFallback {
                    let body = Data("{\"fallback\":true,\"reason\":\"\(error.localizedDescription)\"}".utf8)
                    self.send(connection: connection, status: "200 OK", contentType: "application/json", body: body)
                } else {
                    let body = Data("{\"error\":\"\(error.localizedDescription)\"}".utf8)
                    self.send(connection: connection, status: "502 Bad Gateway", contentType: "application/json", body: body)
                }
                return
            }

            guard let data = data, (200..<300).contains(httpStatus) else {
                if gracefulFallback {
                    let body = Data("{\"fallback\":true,\"upstreamStatus\":\(httpStatus)}".utf8)
                    self.send(connection: connection, status: "200 OK", contentType: "application/json", body: body)
                } else {
                    self.send(
                        connection: connection,
                        status: "\(max(400, httpStatus)) Upstream Error",
                        contentType: "application/json",
                        body: data ?? Data()
                    )
                }
                return
            }

            let mime = (response as? HTTPURLResponse)?.mimeType ?? "application/json"
            self.send(connection: connection, status: "200 OK", contentType: mime, body: data)
        }.resume()
    }

    private func serveStaticAsset(target: String, connection: NWConnection) {
        let cleanPath = target.components(separatedBy: "?").first ?? "/"
        let relative = cleanPath == "/" ? "index.html" : String(cleanPath.dropFirst())

        // Prevent path traversal
        let sanitized = relative.replacingOccurrences(of: "..", with: "")
        var fileURL = webRootURL.appendingPathComponent(sanitized)

        if !FileManager.default.fileExists(atPath: fileURL.path) {
            fileURL = webRootURL.appendingPathComponent("index.html")
        }

        guard let data = try? Data(contentsOf: fileURL) else {
            send(
                connection: connection,
                status: "404 Not Found",
                contentType: "text/plain",
                body: Data("Asset not found".utf8)
            )
            return
        }

        let mime = mimeType(for: fileURL.pathExtension.lowercased())
        send(connection: connection, status: "200 OK", contentType: mime, body: data)
    }

    private func send(connection: NWConnection, status: String, contentType: String, body: Data) {
        let header = [
            "HTTP/1.1 \(status)",
            "Content-Type: \(contentType)",
            "Content-Length: \(body.count)",
            "Access-Control-Allow-Origin: *",
            "Cache-Control: no-cache",
            "Connection: close",
            "",
            ""
        ].joined(separator: "\r\n")

        var payload = Data(header.utf8)
        payload.append(body)

        connection.send(content: payload, completion: .contentProcessed { _ in
            connection.cancel()
        })
    }

    private func mimeType(for ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "woff2": return "font/woff2"
        case "wasm": return "application/wasm"
        default: return "application/octet-stream"
        }
    }
}
