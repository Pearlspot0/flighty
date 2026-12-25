import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    /// Resolves Flighty.app/web reliably even when loaded via LiveContainer's dlopen() guest loader.
    static func resolveWebRootURL() -> URL {
        let candidates: [URL?] = [
            Bundle(for: AppDelegate.self).url(forResource: "web", withExtension: nil),
            Bundle.main.url(forResource: "web", withExtension: nil),
            Bundle(for: AppDelegate.self).resourceURL?.appendingPathComponent("web"),
            Bundle.main.resourceURL?.appendingPathComponent("web"),
            Bundle(for: AppDelegate.self).bundleURL.appendingPathComponent("web"),
            Bundle.main.bundleURL.appendingPathComponent("web")
        ]
        for case let url? in candidates {
            let index = url.appendingPathComponent("index.html")
            if FileManager.default.fileExists(atPath: index.path) {
                return url
            }
        }
        return Bundle(for: AppDelegate.self).bundleURL.appendingPathComponent("web")
    }

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        true
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let config = UISceneConfiguration(
            name: "Default Configuration",
            sessionRole: connectingSceneSession.role
        )
        config.delegateClass = SceneDelegate.self
        return config
    }
}
