import CoolapkKit
import Foundation

private struct FeedSnapshot: Encodable {
    let updatedAt: String
    let source: String
    let fetchedPages: Int
    let items: [FeedSnapshotItem]
}

private struct FeedSnapshotItem: Encodable {
    let id: String
    let username: String
    let avatar: String
    let uid: String
    let message: String
    let messageTitle: String
    let time: String
    let category: String
    let tag: String
    let likes: Int
    let comments: Int
    let images: [String]
    let url: String
}

@main
private enum WebFeedExporter {
    static func main() async throws {
        guard CommandLine.arguments.count == 3,
              CommandLine.arguments[1] == "--output" else {
            throw ExportError.usage
        }

        var items: [FeedSnapshotItem] = []
        var seenIDs = Set<String>()
        var fetchedPages = 0
        for page in 1...3 {
            let rows = try await API.homeFeed(page: page)
            let pageItems = rows.compactMap { row -> FeedSnapshotItem? in
                guard case let .feed(feed) = row,
                      !feed.effectiveFeedID.isEmpty,
                      seenIDs.insert(feed.effectiveFeedID).inserted else { return nil }
                let feedType = feed.feedType.lowercased()
                let searchableText = "\(feed.feedTypeName) \(FeedHTMLParser.plainText(feed.message))".lowercased()
                let photoKeywords = ["摄影", "随手拍", "酷图", "拍照", "手机摄影", "壁纸", "风景照", "影像分享"]
                let digitalKeywords = [
                    "手机", "平板", "笔记本", "电脑", "耳机", "相机", "数码", "处理器", "骁龙", "天玑",
                    "折叠屏", "小米", "红米", "华为", "荣耀", "苹果", "iphone", "ipad", "oppo", "vivo",
                    "一加", "三星", "魅族", "pixel", "hyperos", "ios"
                ]
                let category: String
                if feedType.contains("picture") || feedType.contains("image")
                    || photoKeywords.contains(where: { searchableText.contains($0) }) {
                    category = "photo"
                } else if ["product", "apk", "digital", "rating", "news"].contains(where: { feedType.contains($0) })
                    || digitalKeywords.contains(where: { searchableText.contains($0) }) {
                    category = "digital"
                } else {
                    category = "life"
                }
                let title = feed.feedTypeName.isEmpty ? "动态" : feed.feedTypeName
                let encodedID = feed.effectiveFeedID.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)
                    ?? feed.effectiveFeedID
                return FeedSnapshotItem(
                    id: feed.effectiveFeedID,
                    username: feed.username.isEmpty ? "匿名酷友" : feed.username,
                    avatar: feed.avatar,
                    uid: feed.uid,
                    message: feed.message,
                    messageTitle: feed.messageTitle,
                    time: feed.datelineText,
                    category: category,
                    tag: title,
                    likes: feed.likeNum,
                    comments: feed.replyNum > 0 ? feed.replyNum : feed.commentNum,
                    images: feed.mediaItems.prefix(4).map(\.thumbnailUrl),
                    url: "https://www.coolapk.com/feed/\(encodedID)"
                )
            }
            fetchedPages = page
            items.append(contentsOf: pageItems)
            guard !rows.isEmpty else { break }
        }
        guard !items.isEmpty else { throw ExportError.noPublicFeeds }

        let formatter = ISO8601DateFormatter()
        let snapshot = FeedSnapshot(
            updatedAt: formatter.string(from: Date()),
            source: "Coolapk public home feed",
            fetchedPages: fetchedPages,
            items: items
        )
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(snapshot)
        let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])
        try FileManager.default.createDirectory(
            at: outputURL.deletingLastPathComponent(),
            withIntermediateDirectories: true
        )
        try data.write(to: outputURL, options: .atomic)
        print("Exported \(items.count) public Coolapk feeds from \(fetchedPages) pages to \(outputURL.path)")
    }
}

private enum ExportError: Error, LocalizedError {
    case usage
    case noPublicFeeds

    var errorDescription: String? {
        switch self {
        case .usage:
            "Usage: WebFeedExporter --output <path>"
        case .noPublicFeeds:
            "Coolapk returned no public home-feed items."
        }
    }
}
