import UIKit
import WebKit

final class FlightyViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let assetServer: LocalAssetServer
    private var webView: WKWebView!
    private var hasLoadedInitialPage = false

    private static let cockpitBg = UIColor(red: 11.0 / 255.0, green: 15.0 / 255.0, blue: 25.0 / 255.0, alpha: 1.0)

    init(assetServer: LocalAssetServer) {
        self.assetServer = assetServer
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        .lightContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Self.cockpitBg

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.websiteDataStore = .default()

        let wv = WKWebView(frame: .zero, configuration: config)
        wv.translatesAutoresizingMaskIntoConstraints = false
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.isOpaque = false
        wv.backgroundColor = Self.cockpitBg
        wv.scrollView.backgroundColor = Self.cockpitBg
        wv.scrollView.bounces = false
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, *) {
            wv.isInspectable = true
        }

        view.addSubview(wv)
        NSLayoutConstraint.activate([
            wv.topAnchor.constraint(equalTo: view.topAnchor),
            wv.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            wv.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            wv.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])

        self.webView = wv
        bootWebApp()
    }

    func bootWebApp() {
        assetServer.start { [weak self] port in
            guard let self = self, let port = port, port > 0 else { return }
            if !self.hasLoadedInitialPage {
                self.hasLoadedInitialPage = true
                if let url = URL(string: "http://127.0.0.1:\(port)/") {
                    self.webView.load(URLRequest(url: url))
                }
            }
        }
    }

    func handleForegroundResume() {
        assetServer.restartIfNeeded { [weak self] port in
            guard let self = self, let port = port, port > 0 else { return }
            if !self.hasLoadedInitialPage, let url = URL(string: "http://127.0.0.1:\(port)/") {
                self.hasLoadedInitialPage = true
                self.webView.load(URLRequest(url: url))
            }
        }
    }

    // Open external http/https links outside loopback in Safari cleanly
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }
        if url.host == "127.0.0.1" || url.host == "localhost" || url.scheme == "about" || url.scheme == "blob" {
            decisionHandler(.allow)
            return
        }
        if navigationAction.navigationType == .linkActivated,
           url.scheme == "http" || url.scheme == "https" {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    // Recover gracefully if iOS jetsams the WebContent process while backgrounded
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}
