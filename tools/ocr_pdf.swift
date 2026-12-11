import Foundation
import PDFKit
import Vision
import AppKit

let path = CommandLine.arguments[1]
let outDir = CommandLine.arguments[2]
let from = Int(CommandLine.arguments[3])!
let to = Int(CommandLine.arguments[4])!
guard let doc = PDFDocument(url: URL(fileURLWithPath: path)) else { print("ERR"); exit(1) }
let scale: CGFloat = 2.2
for i in from..<min(to, doc.pageCount) {
  guard let page = doc.page(at: i) else { continue }
  let rect = page.bounds(for: .mediaBox)
  let w = Int(rect.width * scale), h = Int(rect.height * scale)
  guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { continue }
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
  ctx.scaleBy(x: scale, y: scale)
  page.draw(with: .mediaBox, to: ctx)
  guard let img = ctx.makeImage() else { continue }
  let req = VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  req.recognitionLanguages = ["zh-Hans", "zh-Hant"]
  req.usesLanguageCorrection = true
  let handler = VNImageRequestHandler(cgImage: img, options: [:])
  do { try handler.perform([req]) } catch { continue }
  var lines: [(CGFloat, CGFloat, String)] = []
  for obs in (req.results ?? []) {
    guard let top = obs.topCandidates(1).first else { continue }
    let b = obs.boundingBox
    lines.append((1 - b.origin.y, b.origin.x, top.string))
  }
  lines.sort { $0.0 < $1.0 }
  let text = lines.map { $0.2 }.joined(separator: "\n")
  try? text.write(toFile: "\(outDir)/p\(String(format: "%04d", i+1)).txt", atomically: true, encoding: .utf8)
  if (i - from) % 20 == 0 { print("done \(i+1)") }
}
print("FINISHED \(from)-\(to)")
