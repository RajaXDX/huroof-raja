// QuestionBank.swift — بنك الأسئلة على الساعة
//
// الملف نفسه الذي تقرؤه اللعبة (data/questions.json) يُحزم في تطبيق الساعة
// كما هو، فلا نسخة ثانية تتأخر عن الأصل. الخيارات الخاطئة تُبنى بالقاعدة
// نفسها التي في game.js (`buildOptions`): من `choices` أولاً، ثم من إجابات
// أسئلة الحرف نفسه، بلا تكرار بعد توحيد الكتابة.

import Foundation

struct BankQuestion: Decodable {
    let q: String
    let a: String
    let choices: [String]?
    let alt: [String]?
    let d: Int?
    let cat: String?
}

private struct BankFile: Decodable {
    let letters: [String: [BankQuestion]]
}

struct WatchQuestion: Identifiable {
    let id = UUID()
    let letter: String
    let text: String
    let answer: String
    let options: [String]
}

enum Level: String, CaseIterable, Identifiable {
    case easy, medium, hard, mixed

    var id: String { rawValue }

    var title: String {
        switch self {
        case .easy: return "سهل"
        case .medium: return "متوسط"
        case .hard: return "صعب"
        case .mixed: return "مختلط"
        }
    }

    var levels: Set<Int> {
        switch self {
        case .easy: return [1]
        case .medium: return [2]
        case .hard: return [3]
        case .mixed: return [1, 2, 3]
        }
    }
}

final class QuestionBank {
    static let shared = QuestionBank()

    private(set) var letters: [String: [BankQuestion]] = [:]

    private init() {
        guard let url = Bundle.main.url(forResource: "questions", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let file = try? JSONDecoder().decode(BankFile.self, from: data) else { return }
        letters = file.letters.filter { !$0.value.isEmpty }
    }

    var count: Int { letters.values.reduce(0) { $0 + $1.count } }

    /// كل أسئلة المستوى: (الحرف، السؤال)
    func pool(level: Level) -> [(letter: String, item: BankQuestion)] {
        var out: [(letter: String, item: BankQuestion)] = []
        for (letter, list) in letters {
            for item in list where level.levels.contains(item.d ?? 2) {
                out.append((letter: letter, item: item))
            }
        }
        return out
    }

    /// سؤال بأربعة اختيارات مخلوطة
    func makeQuestion(letter: String, item: BankQuestion) -> WatchQuestion {
        var seen: Set<String> = [Self.normalize(item.a)]
        for a in item.alt ?? [] { seen.insert(Self.normalize(a)) }
        var wrong: [String] = []
        let candidates = (item.choices ?? []) + (letters[letter] ?? []).map { $0.a }.shuffled()
        for c in candidates where wrong.count < 3 {
            let n = Self.normalize(c)
            if n.isEmpty || seen.contains(n) { continue }
            seen.insert(n)
            wrong.append(c)
        }
        return WatchQuestion(letter: letter, text: item.q, answer: item.a,
                             options: ([item.a] + wrong).shuffled())
    }

    /// توحيد الكتابة للمقارنة — كـ`normalizeAnswer` في game.js
    static func normalize(_ s: String) -> String {
        var scalars = String.UnicodeScalarView()
        for u in s.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars {
            let v = u.value
            if (0x064B...0x0652).contains(v) || v == 0x0640 { continue }   // التشكيل والتطويل
            scalars.append(u)
        }
        var t = String(scalars)
        if t.hasPrefix("ال") && t.count > 3 { t = String(t.dropFirst(2)) }
        for (from, to) in [("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي")] {
            t = t.replacingOccurrences(of: from, with: to)
        }
        return t
    }
}
