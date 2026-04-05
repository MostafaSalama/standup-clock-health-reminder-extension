# StandUp Clock — Vibrant Vitality

A premium, modern Chrome extension that combines a sleek digital clock with intelligent stand-up reminders to promote better health and productivity during work hours.

# [Install it now ](https://chromewebstore.google.com/detail/standup-clock-health-remi/nbiednbpbmooeeihmeodnlkkgfanfngo)
*(Note: Requires updating to v2.0 for the Vibrant Vitality redesign)*

## 📸 The Design

### The "Luminous Pulse" Popup
![StandUp Clock Popup](screenshots/popup.png)

### The "Bento Grid" Preferences
![StandUp Clock Preferences](pref.png)

## 🌟 The "Luminous Pulse" Experience

We reimagined health tracking by moving away from clinical dashboards toward an atmospheric experience. The new **Vitality Horizon** design system utilizes fluid glassmorphism, deep tonal layering, and vibrant gradients to create a UI that feels like a natural extension of your workflow—a soft, translucent overlay that breathes life into your day.

### ⏰ Atmospheric Digital Clock
- **Real-time display** with a high-legibility precision interface
- **"Digital Glow" text styling** using Space Grotesk typography
- **Current date** with day name, month, date, and year

### 🚶‍♂️ Intelligent Health Reminders
- **Customizable intervals** with quick presets (30m, 1h, 1.5h, 2h)
- **Three notification styles**: Friendly, Professional, and Motivational
- **Snooze functionality** for busy moments (15-minute delay)
- **Working hours enforcement** to automatically silence alerts during downtime

### 📊 Vitality Insights
- **Animated Progress Ring** for daily stand-up tracking
- **Weekly Consistency Chart** visualizing your week at a glance
- **Lifetime Pulse** tracking your total stand-ups across time
- **Current Streak Tracking** rewarding consecutive active days
- **Unlockable Achievements** based on your consistency and total activity

## 🛠️ Technologies Used

- **Manifest V3** - Latest Chrome extension standard
- **Service Workers** - Background processing for alarms and rules
- **Chrome APIs** - Notifications, Alarms, Storage
- **Vanilla CSS** - State-of-the-art Glassmorphism, CSS Custom Properties (Tokens), and SVG animations
- **Modern JavaScript** - ES6 classes, async/await, and single-source-of-truth state management

## 📁 Project Structure

```
StandUp-Clock-Extension/
│
├── manifest.json          # Extension configuration and permissions
├── design-tokens.css      # Core brand colors, typography, and spacing variables
├── popup.html             # Main atmospheric interface
├── popup.css              # Styling for the main clock and progress ring
├── popup.js               # UI logic and background communication
├── background.js          # Service worker for reminders and background state
├── options.html           # Bento-grid settings and statistics dashboard
├── options.css            # Styling for the comprehensive preferences page
├── options.js             # Options logic, chart rendering, and data management
├── icons/                 # Extension icons in multiple sizes
│   ├── create-icons.html  # Canvas tool to generate new brand icons
│   └── icon*.png          # Generated icon files
└── README.md              # This documentation
```

## 🚀 Installation & Setup

### Prerequisites
- **Google Chrome** 88+ or **Chromium-based browser**
- **Developer mode** enabled in Chrome

### Installation / Update Steps

1. **Get the files:**
   Clone or download the project folder.

2. **Generate the icons (if missing):**
   - Open `icons/create-icons.html` in your browser.
   - Click "Download All Icons" to generate the 16, 32, 48, and 128px PNGs.
   - Ensure they are placed in the `icons/` directory.

3. **Load the extension in Chrome:**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (toggle in top-right)
   - Click **"Load unpacked"**
   - Select the project folder.
   
*(If updating from v1.0, click the "Reload" circle icon on the extension card in `chrome://extensions/` after downloading the new files).*

4. **Pin the extension:**
   - Click the puzzle piece icon in Chrome toolbar
   - Find "StandUp Clock" and click the pin icon

### First-Time Setup
1. **Click the extension icon** to open the Luminous Pulse popup.
2. **Click the settings gear** instantly open the Preferences dashboard:
   - Set your preferred reminder interval.
   - Configure your working hours to protect downtime.
   - Choose your preferred notification personality.
3. Grant notification permissions if prompted by your operating system.


---

**Happy Coding & Healthy Working! 🎉**
