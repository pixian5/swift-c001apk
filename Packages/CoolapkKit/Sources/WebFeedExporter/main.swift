import CoolapkKit
import Foundation

private struct FeedSnapshot: Encodable {
    let updatedAt: String
    let home: [FeedSnapshotItem]
    let headline: [FeedSnapshotItem]
    let ranking: [FeedSnapshotItem]
    let pictures: [FeedSnapshotItem]
    let dyh: [FeedSnapshotItem]
    let questions: [FeedSnapshotItem]
    let reviews: [FeedSnapshotItem]
    let apps: [CatalogSnapshotItem]
    let channels: [ChannelSnapshotItem]
    let hotWords: [String]
    let hotResults: [String: [FeedSnapshotItem]]
    let topicTabs: [ChannelSnapshotItem]
    let productTabs: [ChannelSnapshotItem]
    let productCategories: [ChannelSnapshotItem]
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
    let kind: String
}

private struct CatalogSnapshotItem: Encodable {
    let id: String
    let title: String
    let subtitle: String
    let description: String
    let image: String
    let category: String
    let version: String
    let score: String
    let url: String
}

private struct ChannelSnapshotItem: Encodable {
    let id: String
    let title: String
    let subtitle: String
    let image: String
    let url: String
}

@main
private enum WebFeedExporter {
    static func main() async throws {
        guard CommandLine.arguments.count == 3,
              CommandLine.arguments[1] == "--output" else {
            throw ExportError.usage
        }

        var seenIDs = Set<String>()
        var home: [FeedSnapshotItem] = []
        for page in 1...3 {
            let rows = try await API.homeFeed(page: page)
            let pageItems = feedItems(from: rows, seenIDs: &seenIDs)
            home.append(contentsOf: pageItems)
            guard !rows.isEmpty else { break }
        }
        guard !home.isEmpty else { throw ExportError.noPublicFeeds }

        let headlineRows = await optionalRows("头条") {
            try await API.headlineFeed(page: 1)
        }
        let headline = feedItems(from: headlineRows)
        let rankingRows = await optionalRows("热榜") {
            try await API.pageFeed(pageName: "V9_HOME_TAB_RANKING", page: 1)
        }
        let ranking = feedItems(from: rankingRows)
        let pictureRows = await optionalRows("酷图") {
            try await API.coolPic(page: 1)
        }
        let pictures = feedItems(from: pictureRows)
        let dyhRows = await optionalRows("看看号") {
            try await API.dyhSubscribe(page: 1)
        }
        let dyh = feedItems(from: dyhRows)
        let questionRows = await optionalRows("问答") {
            try await API.pageFeed(pageName: "V9_HOME_TAB_WENDA", page: 1)
        }
        let questions = feedItems(from: questionRows)
        let reviewRows = await optionalRows("数码评测") {
            try await API.reviewFeeds(page: 1)
        }
        let reviews = feedItems(from: reviewRows)

        var apps: [CatalogSnapshotItem] = []
        for type in 1...2 {
            do {
                let rows = try await API.appIndex(type: type, page: 1)
                for row in rows {
                    if case let .app(app) = row, !app.id.isEmpty {
                        apps.append(CatalogSnapshotItem(
                            id: app.id,
                            title: app.title,
                            subtitle: app.subtitle,
                            description: app.description,
                            image: app.logo,
                            category: type == 1 ? "应用" : "游戏",
                            version: app.version,
                            score: app.score,
                            url: "https://www.coolapk.com/apk/\(app.id)"
                        ))
                    }
                }
            } catch {
                log("Unable to fetch \(type == 1 ? "应用" : "游戏")列表: \(error.localizedDescription)")
            }
        }

        let channels = await optionalValue("发现频道", fallback: [ChannelSnapshotItem]()) {
            try await API.discoverChannels().map { channel in
                ChannelSnapshotItem(
                    id: channel.id,
                    title: channel.title,
                    subtitle: channel.subtitle,
                    image: channel.style,
                    url: coolapkWebURL(channel.url)
                )
            }
        }
        let hotWords = await optionalValue("热搜词", fallback: [String]()) {
            try await API.hotSearchWords()
        }
        let topicTabs = await optionalValue("话题分类", fallback: [ChannelSnapshotItem]()) {
            try await API.topicVerticalTabs().map(channelSnapshot)
        }
        let productTabs = await optionalValue("数码分类", fallback: [ChannelSnapshotItem]()) {
            try await API.productCategoryTabs().map(channelSnapshot)
        }
        let productCategories = await optionalValue("数码产品与品牌", fallback: [ChannelSnapshotItem]()) {
            try await API.productCategoryGroups().flatMap { group in
                group.items.map { item in
                    ChannelSnapshotItem(
                        id: item.id,
                        title: item.title,
                        subtitle: group.title,
                        image: item.image,
                        url: coolapkWebURL(item.url)
                    )
                }
            }
        }
        var hotResults: [String: [FeedSnapshotItem]] = [:]
        for word in hotWords.prefix(5) {
            do {
                let results = try await API.search(keyword: word, type: "feed", page: 1)
                hotResults[word] = feedItems(from: API.rows(from: results))
            } catch {
                log("Unable to search hot word \(word): \(error.localizedDescription)")
            }
        }

        let formatter = ISO8601DateFormatter()
        let snapshot = FeedSnapshot(
            updatedAt: formatter.string(from: Date()),
            home: home,
            headline: headline,
            ranking: ranking,
            pictures: pictures,
            dyh: dyh,
            questions: questions,
            reviews: reviews,
            apps: apps,
            channels: channels,
            hotWords: hotWords,
            hotResults: hotResults,
            topicTabs: topicTabs,
            productTabs: productTabs,
            productCategories: productCategories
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
        print("Exported home=\(home.count), headline=\(headline.count), ranking=\(ranking.count), pictures=\(pictures.count), dyh=\(dyh.count), apps=\(apps.count), channels=\(channels.count) to \(outputURL.path)")
    }

    private static func optionalRows(
        _ name: String,
        load: @Sendable () async throws -> [HomeFeedRow]
    ) async -> [HomeFeedRow] {
        do {
            return try await load()
        } catch {
            log("Unable to fetch \(name): \(error.localizedDescription)")
            return []
        }
    }

    private static func optionalValue<T>(
        _ name: String,
        fallback: T,
        load: @Sendable () async throws -> T
    ) async -> T where T: Sendable {
        do {
            return try await load()
        } catch {
            log("Unable to fetch \(name): \(error.localizedDescription)")
            return fallback
        }
    }

    private static func log(_ message: String) {
        FileHandle.standardError.write(Data("\(message)\n".utf8))
    }

    private static func feedItems(
        from rows: [HomeFeedRow]
    ) -> [FeedSnapshotItem] {
        var seenIDs = Set<String>()
        return feedItems(from: rows, seenIDs: &seenIDs)
    }

    private static func feedItems(
        from rows: [HomeFeedRow],
        seenIDs: inout Set<String>
    ) -> [FeedSnapshotItem] {
        rows.compactMap { row -> FeedSnapshotItem? in
            if case let .dyh(dyh) = row {
                guard !dyh.id.isEmpty, seenIDs.insert("dyh-\(dyh.id)").inserted else { return nil }
                return FeedSnapshotItem(
                    id: "dyh-\(dyh.id)",
                    username: dyh.username.isEmpty ? "酷安看看号" : dyh.username,
                    avatar: dyh.avatar.isEmpty ? dyh.logo : dyh.avatar,
                    uid: dyh.uid,
                    message: dyh.description,
                    messageTitle: dyh.title,
                    time: "",
                    category: "dyh",
                    tag: "看看号",
                    likes: dyh.likeNum,
                    comments: 0,
                    images: [],
                    url: "https://www.coolapk.com/dyh/\(dyh.id)",
                    kind: "dyh"
                )
            }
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
                url: "https://www.coolapk.com/feed/\(encodedID)",
                kind: "feed"
            )
        }
    }

    private static func coolapkWebURL(_ rawURL: String) -> String {
        if rawURL.hasPrefix("http://") || rawURL.hasPrefix("https://") {
            return rawURL
        }
        if rawURL.hasPrefix("#/") {
            return "https://www.coolapk.com/\(rawURL)"
        }
        return "https://www.coolapk.com\(rawURL.hasPrefix("/") ? rawURL : "/\(rawURL)")"
    }

    private static func channelSnapshot(_ section: HomeSection) -> ChannelSnapshotItem {
        ChannelSnapshotItem(
            id: section.id,
            title: section.title,
            subtitle: section.subtitle,
            image: section.style,
            url: coolapkWebURL(section.url)
        )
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
