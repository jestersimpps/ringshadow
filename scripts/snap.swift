import AppKit
import WebKit

final class Shot: NSObject, WKNavigationDelegate {
  let view: WKWebView
  let out: URL
  let script: String
  let wait: Double
  init(page: URL, out: URL, size: NSSize, script: String, wait: Double) {
    self.script = script
    self.wait = wait
    let setup = WKWebViewConfiguration()
    setup.preferences.inactiveSchedulingPolicy = .none
    view = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: setup)
    self.out = out
    super.init()
    view.navigationDelegate = self
    if page.isFileURL { view.loadFileURL(page, allowingReadAccessTo: URL(fileURLWithPath: "/")) } else { view.load(URLRequest(url: page)) }
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { webView.evaluateJavaScript(self.script) }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2 + wait) {
      let config = WKSnapshotConfiguration()
      config.snapshotWidth = NSNumber(value: Double(webView.frame.width))
      webView.takeSnapshot(with: config) { image, error in
        guard let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) else {
          print("snapshot failed", error as Any)
          exit(1)
        }
        try! png.write(to: self.out)
        exit(0)
      }
    }
  }
}

let args = CommandLine.arguments
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let page = args[1].hasPrefix("http") ? URL(string: args[1])! : URL(fileURLWithPath: args[1])
let shot = Shot(page: page, out: URL(fileURLWithPath: args[2]), size: NSSize(width: Double(args[3])!, height: Double(args[4])!), script: args.count > 5 ? args[5] : "0", wait: args.count > 6 ? Double(args[6])! : 0)
_ = shot
app.run()
