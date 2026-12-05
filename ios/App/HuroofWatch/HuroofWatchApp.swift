// HuroofWatchApp.swift — «تحدّي الساعة»: وضع فردي لا يوجد إلا على Apple Watch.
// سؤال وأربعة اختيارات كالأونلاين، بلا لوحة ولا خلايا.

import SwiftUI

@main
struct HuroofWatchApp: App {
    @StateObject private var game = WatchGame()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(game)
                .environment(\.layoutDirection, .rightToLeft)
                .onAppear { game.applyScreenshotMode() }
        }
    }
}
