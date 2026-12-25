import UIKit

/// UISceneDelegate supporting both LiveContainer fullscreen launch,
/// LiveContainer Multitasking resizable virtual windows, and iOS 15-27 scene lifecycle.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var assetServer: LocalAssetServer?
    private var rootController: FlightyViewController?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }

        let webRoot = AppDelegate.resolveWebRootURL()
        let server = LocalAssetServer(webRootURL: webRoot)
        self.assetServer = server

        let vc = FlightyViewController(assetServer: server)
        self.rootController = vc

        let win = UIWindow(windowScene: windowScene)
        win.backgroundColor = UIColor(red: 11.0 / 255.0, green: 15.0 / 255.0, blue: 25.0 / 255.0, alpha: 1.0)
        win.rootViewController = vc
        win.makeKeyAndVisible()
        self.window = win
    }

    func sceneWillEnterForeground(_ scene: UIScene) {
        rootController?.handleForegroundResume()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        rootController?.handleForegroundResume()
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        assetServer?.stop()
        assetServer = nil
        rootController = nil
        window = nil
    }
}
