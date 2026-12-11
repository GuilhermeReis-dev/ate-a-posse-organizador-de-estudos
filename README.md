# Até a Posse

**English** | [Português](README.pt-BR.md)

A free, open-source study organizer for Brazilian exam candidates: public-service exams (*concursos*), the OAB bar exam, ENEM and university students. It tells you what to study now, when to review each subject, and how much progress you have made.

The interface is in Brazilian Portuguese.

## What the app does

- **Study cycle:** a queue of subjects and the time assigned to each one.
- **Spaced review in 4 groups:** organizes your reviews into 4 groups and shows your accuracy rate in each.
- **Tática de Guerrilha ("Guerrilla Tactic"):** a short, focused study mode for your hardest topics.
- **Cronômetro Caveira ("Skull Timer"):** times each study block and builds your day out of blocks.
- **History:** everything you have studied, day by day.
- **Performance:** charts and a priority list (what deserves more attention).

The app starts **empty**. You add your own subjects, the lessons for each one and your exam date. Nothing comes pre-filled.

To help you get started, the Today screen shows **First steps** while the app is empty (they are also in Settings), and every screen has an **"i"** icon that explains how to use it.

You can **install the app to the home screen** of your phone or PC straight from the browser, and it **works offline**. The privacy policy is at [public/privacidade.html](public/privacidade.html). The page [public/sobre.html](public/sobre.html) explains the app step by step.

## How your data is stored

You choose where your data lives:

1. **This device only (no account):** the default. No internet and no login needed. Data stays in this device's browser. If you switch devices or clear the browser data, it is lost.
2. **Your own Firebase project:** connect the app to a free Firebase project of your own, sign in with Google, and your data syncs across your devices. Step-by-step instructions are in [INSTALAR.md](INSTALAR.md).

Even with Firebase, the app works offline and syncs automatically when the connection returns.

In Settings, when signed in, the **"Delete my cloud data"** button deletes your cloud data and your sign-in registration in this app (not your Google account), then signs you out. Google asks you to confirm the account first; the privacy policy explains the details.

## Requirements

- **Node.js 22** or newer: <https://nodejs.org>
- **npm**, which comes with Node.js.

## Install and run

Open a terminal in the project folder and run:

```bash
npm install
```

To open the app in the browser in development mode:

```bash
npm run dev
```

Then open the address shown in the terminal (`http://localhost:5180`).

## Test

```bash
npm test
```

On 2026-12-11, the result was **481 tests in 27 files; 479 pass** (the 2 `metaHoras` 3 a.m. tests fail depending on the clock/timezone, unrelated to this change). It takes about 5 seconds.

To run only the tests of one folder, for example the review engine:

```bash
npx vitest run src/motor/revisao
```

## Build for production

```bash
npm run build
```

This type-checks the TypeScript code and generates the `dist/` folder, ready to deploy on any static hosting service. To deploy to Firebase Hosting, see [INSTALAR.md](INSTALAR.md).

## Project structure (summary)

- `src/motor/`: the pure app rules (review, cycle, guerrilla) and their tests.
- `src/dados/`: app state, actions and Firebase sync.
- `src/telas/`: screens and visuals.
- `src/caveira/`: the Cronômetro Caveira (Skull Timer).
- `src/testes/`: fake data used in tests.

## License

This project is licensed under the MIT license. See the [LICENSE](LICENSE) file.
