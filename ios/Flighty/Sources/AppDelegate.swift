import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    private var assetServer: LocalAssetServer?
    private var rootController: FlightyViewController?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        let webRoot = Bundle.main.resourceURL?.appendingPathComponent("web")
            ?? Bundle.main.bundleURL.appendingPathComponent("web")
        let server = LocalAssetServer(webRootURL: webRoot)
        self.assetServer = server

        let vc = FlightyViewController(assetServer: server)
        self.rootController = vc

        let win = UIWindow(frame: UIScreen.main.bounds)
        win.backgroundColor = UIColor(red: 11.0 / 255.0, green: 15.0 / 255.0, blue: 25.0 / 255.0, alpha: 1.0)
        win.rootViewController = vc
        win.makeKeyAndVisible()
        self.window = win

        return true
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        rootController?.handleForegroundResume()
    }
}
