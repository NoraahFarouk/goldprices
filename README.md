# AURA Gold Live Price Dashboard

A highly polished, responsive web dashboard built with Vanilla JS, HTML, and CSS that tracks the real-time spot price of Gold (XAU) in multiple currencies. It includes live interactive charts, currency and weight calculators, karat-by-karat breakdowns, and custom price alerts.

## Key Features

- **Live Gold Price Monitor**: Tracks the spot price of gold per troy ounce, featuring automatic background updates (every 60 seconds) and simulated micro-fluctuations (every 6 seconds) to keep the data feel active.
- **Multi-Currency Support**: Instant conversion across USD, EUR, GBP, JPY, AUD, and CAD.
- **Karat Price Calculator**: Breakdowns of pricing per gram and per kilogram across different gold purities (24K, 22K, 18K, 14K, 10K) based on the current live exchange rate.
- **Investment Weight Converter**: Interactive form to calculate equivalents between different units (Troy Ounces, Grams, Kilograms) and fiat currencies.
- **Interactive SVG Trend Chart**: A custom, lightweight SVG sparkline chart featuring vertical crosshairs, smooth path coordinates, area fills, and hover details (supporting 24-hour, 7-day, and 30-day view trends).
- **Price Alert System**: Set thresholds (Price rises above / Price falls below USD target) that trigger slide-in notifications and a customized audio alert using the Web Audio API.
- **Theme Controller**: Seamless switching between dark/light themes with localized state persistence.

## Tech Stack

- **Core**: Vanilla HTML5, JavaScript (ES6+).
- **Style**: Custom CSS variables, CSS grid/flexbox, transitions, backdrop glassmorphism, responsive styles.
- **External Services**: Free exchange rates & commodities data from the [FreeExchangeRateApi](https://github.com/haxqer/FreeExchangeRateApi).
- **Security & Portability**: Completely serverless, client-side, zero-dependency, and keyless implementation.

## How to Run Locally

You can launch the tracker on your local system using any standard HTTP server to avoid potential browser CORS restrictions with files opened directly via the `file://` protocol.

### Option 1: Using Python (Simplest)
Open your terminal in this directory and execute:
```bash
python -m http.server 8000
```
Then navigate to `http://localhost:8000` in your web browser.

### Option 2: Using Node.js (via live-server or serve)
```bash
npx serve ./
```
Or:
```bash
npx live-server
```

### Option 3: Using VS Code Extension
Right-click on `index.html` and select **Open with Live Server**.
