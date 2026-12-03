import CoolapkKit
import Foundation

private struct FeedSnapshot: Encodable {
    let updatedAt: String
    let source: String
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

        let rows = try await API.homeFeed(page: 1)
        let items = rows.compactMap { row -> FeedSnapshotItem? in
            guard case let .feed(feed) = row, !feed.effectiveFeedID.isEmpty else { return nil }
            let feedType = feed.feedType.lowercased()
            let category: String
            if feedType.contains("picture") || feedType.contains("image") {
                category = "photo"
            } else if ["product", "apk", "digital", "rating", "news"].contains(where: { feedType.contains($0) }) {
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
        guard !items.isEmpty else { throw ExportError.noPublicFeeds }

        let formatter = ISO8601DateFormatter()
        let snapshot = FeedSnapshot(
            updatedAt: formatter.string(from: Date()),
            source: "Coolapk public home feed",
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
        print("Exported \(items.count) public Coolapk feeds to \(outputURL.path)")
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
