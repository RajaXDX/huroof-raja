// ContentView.swift — شاشات «تحدّي الساعة»: القائمة، والسؤال، والنتيجة.
// كل القرارات في WatchGame؛ هنا الرسم فقط.

import SwiftUI

private let accent = Color(red: 0x86 / 255, green: 0xEF / 255, blue: 0xAC / 255)
private let rightGreen = Color(red: 0x1F / 255, green: 0x9D / 255, blue: 0x55 / 255)
private let wrongRed = Color(red: 0xD6 / 255, green: 0x45 / 255, blue: 0x45 / 255)

/// مسدّس بأطراف علوية وسفلية — شكل خلية اللعبة
struct Hexagon: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.midX, y: r.minY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.minY + r.height * 0.25))
        p.addLine(to: CGPoint(x: r.maxX, y: r.minY + r.height * 0.75))
        p.addLine(to: CGPoint(x: r.midX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.minX, y: r.minY + r.height * 0.75))
        p.addLine(to: CGPoint(x: r.minX, y: r.minY + r.height * 0.25))
        p.closeSubpath()
        return p
    }
}

struct LetterHex: View {
    let letter: String
    var size: CGFloat = 34
    var body: some View {
        Text(letter)
            .font(.system(size: size * 0.5, weight: .black))
            .foregroundColor(.black)
            .frame(width: size, height: size * 1.14)
            .background(Hexagon().fill(accent))
            .accessibilityLabel("حرف " + letter)
    }
}

/* زرّ مضغوط: أزرار الساعة الافتراضية بارتفاع ~50 نقطة، فلا يظهر من
   الاختيارات الأربعة إلا اثنان، ونصّها رمادي باهت. هنا 34 نقطة ونص أبيض. */
struct ChipStyle: ButtonStyle {
    var fill: Color
    var text: Color = .white
    var bold = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.footnote.weight(bold ? .bold : .semibold))
            .foregroundColor(text)
            .multilineTextAlignment(.center)
            .lineLimit(2)
            .minimumScaleFactor(0.8)
            .padding(.horizontal, 6)
            .frame(maxWidth: .infinity, minHeight: 34)
            .background(RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(fill.opacity(configuration.isPressed ? 0.7 : 1)))
    }
}

private let chipGray = Color(white: 0.2)

struct ContentView: View {
    @EnvironmentObject var game: WatchGame

    var body: some View {
        switch game.phase {
        case .menu: MenuView()
        case .playing: QuestionView()
        case .result: ResultView()
        }
    }
}

// ------------------------------------------------------------- القائمة

struct MenuView: View {
    @EnvironmentObject var game: WatchGame

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                LetterHex(letter: "ح", size: 30)
                Text("تحدّي الساعة")
                    .font(.headline)
                Text("١٠ أسئلة، ٢٠ ثانية لكل سؤال")
                    .font(.caption2)
                    .foregroundColor(.secondary)
                    .multilineTextAlignment(.center)

                Button("ابدأ — \(game.level.title)") { game.start() }
                    .buttonStyle(ChipStyle(fill: accent, text: .black, bold: true))

                Text("المستوى")
                    .font(.caption2)
                    .foregroundColor(.secondary)
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 5) {
                    ForEach(Level.allCases) { lvl in
                        let on = game.level == lvl
                        Button(lvl.title) { game.level = lvl }
                            .buttonStyle(ChipStyle(fill: on ? accent.opacity(0.25) : chipGray,
                                                   text: on ? accent : .white, bold: on))
                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(on ? accent : .clear, lineWidth: 1.5))
                            .accessibilityAddTraits(on ? .isSelected : [])
                    }
                }

                let best = game.best(for: game.level)
                if best > 0 {
                    Text("أفضل نتيجة «\(game.level.title)»: \(best) من \(WatchGame.roundSize)")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                        .multilineTextAlignment(.center)
                }
                if QuestionBank.shared.count == 0 {
                    Text("تعذّر تحميل الأسئلة")
                        .font(.caption2)
                        .foregroundColor(wrongRed)
                }
            }
            .padding(.horizontal, 4)
        }
    }
}

// ------------------------------------------------------------- السؤال

struct QuestionView: View {
    @EnvironmentObject var game: WatchGame
    private let clock = Timer.publish(every: 0.5, on: .main, in: .common).autoconnect()
    @State private var now = Date()

    var body: some View {
        if let q = game.current {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(spacing: 5) {
                        HStack {
                            LetterHex(letter: q.letter, size: 22)
                            Spacer()
                            Text("\(game.index + 1)/\(WatchGame.roundSize)")
                                .font(.caption2.monospacedDigit())
                                .foregroundColor(.secondary)
                        }
                        .id("top")

                        // شريط الوقت مع الرقم — يتوقّف حين يُجاب
                        if game.picked == nil {
                            let left = max(0, game.deadline.timeIntervalSince(now))
                            ProgressView(value: left, total: WatchGame.seconds)
                                .tint(left <= 5 ? wrongRed : accent)
                                .accessibilityLabel("باقٍ \(Int(left.rounded(.up))) ثانية")
                        }

                        Text(q.text)
                            .font(.system(size: 15, weight: .semibold))
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .fixedSize(horizontal: false, vertical: true)

                        ForEach(Array(q.options.enumerated()), id: \.offset) { i, opt in
                            Button(opt) {
                                game.choose(i)
                                withAnimation { proxy.scrollTo("feedback", anchor: .bottom) }
                            }
                            .buttonStyle(ChipStyle(fill: tint(for: i, q: q)))
                            .disabled(game.picked != nil)
                            .opacity(game.picked != nil && tint(for: i, q: q) == chipGray ? 0.5 : 1)
                        }

                        if let p = game.picked {
                            let correct = p >= 0 && q.options[p] == q.answer
                            Text(correct ? "✔ صحيحة!" : (p < 0 ? "⏱ انتهى الوقت — " : "✖ الصحيحة: ") + (correct ? "" : q.answer))
                                .font(.footnote.weight(.bold))
                                .foregroundColor(correct ? rightGreen : wrongRed)
                                .multilineTextAlignment(.center)
                            Button(game.isLast ? "النتيجة" : "التالي") {
                                game.next()
                                proxy.scrollTo("top", anchor: .top)
                            }
                            .buttonStyle(ChipStyle(fill: accent, text: .black, bold: true))
                            .id("feedback")
                        }

                        Text("صح \(game.right)" + (game.streak > 1 ? " · متتالية \(game.streak)" : ""))
                            .font(.caption2)
                            .foregroundColor(.secondary)
                    }
                    .padding(.horizontal, 2)
                }
            }
            .onReceive(clock) { t in
                now = t
                game.tick()
            }
        }
    }

    /// لون الزر بعد الإجابة: الصحيحة خضراء، والمضغوطة الخاطئة حمراء
    private func tint(for i: Int, q: WatchQuestion) -> Color {
        guard let p = game.picked else { return chipGray }
        if q.options[i] == q.answer { return rightGreen }
        if i == p { return wrongRed }
        return chipGray
    }
}

// ------------------------------------------------------------- النتيجة

struct ResultView: View {
    @EnvironmentObject var game: WatchGame

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Text(game.newRecord ? "🏆 رقم قياسي!" : "انتهى التحدّي")
                    .font(.headline)
                Text("\(game.right) من \(WatchGame.roundSize)")
                    .font(.system(size: 34, weight: .black))
                    .foregroundColor(accent)
                if game.bestStreakThisRound > 1 {
                    Text("أطول سلسلة صحيحة: \(game.bestStreakThisRound)")
                        .font(.caption2)
                        .foregroundColor(.secondary)
                }
                Text("أفضل «\(game.level.title)»: \(game.best(for: game.level))")
                    .font(.caption2)
                    .foregroundColor(.secondary)
                Button("مرة ثانية") { game.start() }
                    .buttonStyle(ChipStyle(fill: accent, text: .black, bold: true))
                Button("القائمة") { game.backToMenu() }
                    .buttonStyle(ChipStyle(fill: chipGray))
            }
            .padding(.horizontal, 4)
        }
    }
}
