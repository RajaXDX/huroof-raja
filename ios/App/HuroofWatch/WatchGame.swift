// WatchGame.swift — منطق «تحدّي الساعة»: جولة من عشرة أسئلة، لكل سؤال
// عشرون ثانية وأربعة اختيارات، والنتيجة فوراً. الرسم في ContentView.swift.

import Foundation
import WatchKit

final class WatchGame: ObservableObject {
    enum Phase { case menu, playing, result }

    static let roundSize = 10
    static let seconds: TimeInterval = 20

    @Published var phase: Phase = .menu
    @Published var level: Level {
        didSet { UserDefaults.standard.set(level.rawValue, forKey: "level") }
    }
    @Published private(set) var questions: [WatchQuestion] = []
    @Published private(set) var index = 0
    /// رقم الاختيار المضغوط، و-1 = انتهى الوقت، وnil = لم يُجب بعد
    @Published private(set) var picked: Int?
    @Published private(set) var right = 0
    @Published private(set) var streak = 0
    @Published private(set) var bestStreakThisRound = 0
    @Published private(set) var deadline = Date()

    /// أسئلة عُرضت مؤخراً — لا تتكرّر حتى تنفد أسئلة المستوى
    private var recent: [String]

    init() {
        let saved = UserDefaults.standard.string(forKey: "level") ?? Level.mixed.rawValue
        level = Level(rawValue: saved) ?? .mixed
        recent = UserDefaults.standard.stringArray(forKey: "recent") ?? []
    }

    var current: WatchQuestion? { index < questions.count ? questions[index] : nil }
    var isLast: Bool { index >= questions.count - 1 }

    func best(for level: Level) -> Int {
        UserDefaults.standard.integer(forKey: "best_" + level.rawValue)
    }

    var timeLeft: TimeInterval { max(0, deadline.timeIntervalSinceNow) }

    // ------------------------------------------------------------ الجولة

    func start() {
        let pool = QuestionBank.shared.pool(level: level)
        guard !pool.isEmpty else { return }
        let recentSet = Set(recent)
        var fresh = pool.filter { !recentSet.contains($0.item.q) }
        if fresh.count < Self.roundSize {
            // نفدت أسئلة المستوى: دورة جديدة
            recent.removeAll()
            fresh = pool
        }
        let picks = Array(fresh.shuffled().prefix(Self.roundSize))
        questions = picks.map { QuestionBank.shared.makeQuestion(letter: $0.letter, item: $0.item) }
        recent += picks.map { $0.item.q }
        if recent.count > 600 { recent.removeFirst(recent.count - 600) }
        UserDefaults.standard.set(recent, forKey: "recent")

        index = 0
        right = 0
        streak = 0
        bestStreakThisRound = 0
        picked = nil
        deadline = Date().addingTimeInterval(Self.seconds)
        phase = .playing
    }

    func choose(_ i: Int) {
        guard phase == .playing, picked == nil, let q = current else { return }
        picked = i
        let correct = i >= 0 && q.options[i] == q.answer
        if correct {
            right += 1
            streak += 1
            bestStreakThisRound = max(bestStreakThisRound, streak)
            WKInterfaceDevice.current().play(.success)
        } else {
            streak = 0
            WKInterfaceDevice.current().play(.failure)
        }
    }

    /// يُنادى كل نصف ثانية من الواجهة: انتهاء الوقت = خطأ
    func tick() {
        guard phase == .playing, picked == nil, timeLeft <= 0 else { return }
        choose(-1)
    }

    func next() {
        guard picked != nil else { return }
        if isLast {
            finish()
        } else {
            index += 1
            picked = nil
            deadline = Date().addingTimeInterval(Self.seconds)
            WKInterfaceDevice.current().play(.click)
        }
    }

    private(set) var newRecord = false

    private func finish() {
        let key = "best_" + level.rawValue
        newRecord = right > UserDefaults.standard.integer(forKey: key)
        if newRecord { UserDefaults.standard.set(right, forKey: key) }
        phase = .result
        WKInterfaceDevice.current().play(newRecord ? .success : .notification)
    }

    func backToMenu() {
        phase = .menu
    }

    // ------------------------------------------------- لقطات المتجر

    /* سير «لقطات الساعة» يشغّل التطبيق على المحاكي بالوسيط `-shot` ليفتح
       على الشاشة المطلوبة: menu | question | answered | result. لا أثر له
       في الاستعمال العادي — الوسيط لا يُمرَّر إلا من سطر الأوامر. */
    func applyScreenshotMode() {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-shot"), i + 1 < args.count else { return }
        let mode = args[i + 1]
        if mode == "menu" { return }
        level = .medium
        start()
        // سؤال واضح الطول للّقطة: الأقصر أولاً حتى تظهر الاختيارات الأربعة
        questions.sort { $0.text.count < $1.text.count }
        deadline = Date().addingTimeInterval(14)
        if mode == "answered", let q = current, let i = q.options.firstIndex(of: q.answer) {
            choose(i)
        }
        if mode == "result" {
            for n in 0..<WatchGame.roundSize {
                if let q = current {
                    let right = q.options.firstIndex(of: q.answer) ?? 0
                    choose(n == 3 || n == 7 ? (right + 1) % q.options.count : right)
                }
                next()
            }
        }
    }
}
