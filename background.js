// StandUp Clock Extension - Background Service Worker
// Fixed: duplicate listeners, working hours enforcement, stats single source of truth,
//        badge text, key consistency, daily history tracking, streak tracking

class StandUpClockBackground {
    constructor() {
        this.reminderInterval = 60;
        this.isActive = true;
        this.snoozeUntil = null;
        this.lastStandUp = Date.now();
        this.stats = { today: 0, week: 0, total: 0 };
        this.lastResetDate = this.getTodayString();
        this.weekStartDate = this.getWeekStartString();

        // Working hours
        this.enableWorkingHours = false;
        this.startTime = 9;
        this.endTime = 17;

        // Tracking
        this.dailyHistory = [];
        this.streak = 0;

        // Notification handlers registered once
        this._notificationHandlersRegistered = false;

        this.init();
    }

    async init() {
        console.log('StandUp Clock Background Service Worker initialized');

        await this.loadSettings();
        this.setupReminders();
        this.setupMessageListeners();
        this.setupAlarmListeners();
        this.registerNotificationHandlers();
        this.setupDailyReset();
        this.setupWeeklyReset();
        this.checkDayRollover();
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get([
                'reminderInterval',
                'isActive',
                'stats',
                'lastStandUp',
                'snoozeUntil',
                'lastResetDate',
                'weekStartDate',
                'enableWorkingHours',
                'startTime',
                'endTime',
                'notificationStyle',
                'dailyHistory',
                'streak'
            ]);

            this.reminderInterval = result.reminderInterval || 60;
            this.isActive = result.isActive !== false;
            this.stats = result.stats || { today: 0, week: 0, total: 0 };
            this.lastStandUp = result.lastStandUp || Date.now();
            this.snoozeUntil = result.snoozeUntil || null;
            this.lastResetDate = result.lastResetDate || this.getTodayString();
            this.weekStartDate = result.weekStartDate || this.getWeekStartString();
            this.enableWorkingHours = result.enableWorkingHours || false;
            this.startTime = result.startTime || 9;
            this.endTime = result.endTime || 17;
            this.notificationStyle = result.notificationStyle || 'friendly';
            this.dailyHistory = result.dailyHistory || [];
            this.streak = result.streak || 0;

            console.log('Settings loaded:', {
                reminderInterval: this.reminderInterval,
                isActive: this.isActive,
                stats: this.stats,
                streak: this.streak
            });

        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    async saveSettings() {
        try {
            await chrome.storage.sync.set({
                reminderInterval: this.reminderInterval,
                isActive: this.isActive,
                stats: this.stats,
                lastStandUp: this.lastStandUp,
                snoozeUntil: this.snoozeUntil,
                lastResetDate: this.lastResetDate,
                weekStartDate: this.weekStartDate,
                enableWorkingHours: this.enableWorkingHours,
                startTime: this.startTime,
                endTime: this.endTime,
                dailyHistory: this.dailyHistory,
                streak: this.streak
            });
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    setupReminders() {
        chrome.alarms.clear('standupReminder');

        if (this.isActive) {
            chrome.alarms.create('standupReminder', {
                delayInMinutes: this.reminderInterval,
                periodInMinutes: this.reminderInterval
            });
            console.log(`Reminder set for every ${this.reminderInterval} minutes`);
        }
    }

    setupMessageListeners() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            switch (message.action) {
                case 'toggleReminders':
                    this.handleToggleReminders(message.isActive);
                    break;

                case 'updateInterval':
                    this.handleUpdateInterval(message.interval);
                    break;

                case 'snoozeReminders':
                    this.handleSnoozeReminders(message.snoozeUntil);
                    break;

                case 'recordStandUp':
                    this.handleRecordStandUp(message.timestamp);
                    sendResponse({ success: true });
                    break;

                case 'getStats':
                    sendResponse({ stats: this.stats, streak: this.streak });
                    break;

                case 'updateWorkingHours':
                    this.enableWorkingHours = message.enableWorkingHours;
                    this.startTime = message.startTime;
                    this.endTime = message.endTime;
                    this.saveSettings();
                    break;

                default:
                    break;
            }
            return true;
        });
    }

    setupAlarmListeners() {
        chrome.alarms.onAlarm.addListener((alarm) => {
            if (alarm.name === 'standupReminder') {
                this.handleReminderAlarm();
            } else if (alarm.name === 'dailyReset') {
                this.handleDailyReset();
            } else if (alarm.name === 'weeklyReset') {
                this.handleWeeklyReset();
            }
        });
    }

    // Register notification click handlers ONCE
    registerNotificationHandlers() {
        if (this._notificationHandlersRegistered) return;
        this._notificationHandlersRegistered = true;

        chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
            if (notificationId === 'standupReminder') {
                if (buttonIndex === 0) {
                    this.handleRecordStandUp(Date.now());
                } else if (buttonIndex === 1) {
                    this.handleSnoozeReminders(Date.now() + (15 * 60 * 1000));
                }
                chrome.notifications.clear(notificationId);
            }
        });

        chrome.notifications.onClicked.addListener((notificationId) => {
            if (notificationId === 'standupReminder') {
                chrome.notifications.clear(notificationId);
                // openPopup may not be available in all contexts, wrapped in try-catch
                try {
                    chrome.action.openPopup();
                } catch (e) {
                    console.log('Could not open popup, user can click the icon');
                }
            }
        });
    }

    setupDailyReset() {
        chrome.alarms.clear('dailyReset');

        const now = new Date();
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);

        const minutesUntilMidnight = Math.floor((midnight - now) / (1000 * 60));

        chrome.alarms.create('dailyReset', {
            delayInMinutes: Math.max(minutesUntilMidnight, 1),
            periodInMinutes: 24 * 60
        });
    }

    setupWeeklyReset() {
        chrome.alarms.clear('weeklyReset');

        const now = new Date();
        const nextMonday = new Date();
        const daysUntilMonday = (7 - now.getDay() + 1) % 7 || 7;

        nextMonday.setDate(now.getDate() + daysUntilMonday);
        nextMonday.setHours(0, 0, 0, 0);

        const minutesUntilMonday = Math.floor((nextMonday - now) / (1000 * 60));

        chrome.alarms.create('weeklyReset', {
            delayInMinutes: Math.max(minutesUntilMonday, 1),
            periodInMinutes: 7 * 24 * 60
        });
    }

    // Check if a day rollover happened since last check (handles browser/computer sleep)
    checkDayRollover() {
        const today = this.getTodayString();
        if (today !== this.lastResetDate) {
            this.handleDailyReset();
        }

        const weekStart = this.getWeekStartString();
        if (weekStart !== this.weekStartDate) {
            this.handleWeeklyReset();
        }
    }

    async handleReminderAlarm() {
        console.log('Reminder alarm triggered');

        if (!this.isActive) {
            console.log('Reminders are paused');
            return;
        }

        // Check snooze
        const now = Date.now();
        if (this.snoozeUntil && now < this.snoozeUntil) {
            console.log('Reminders are snoozed');
            return;
        }

        // Clear expired snooze
        if (this.snoozeUntil && now >= this.snoozeUntil) {
            this.snoozeUntil = null;
            await this.saveSettings();
        }

        // Working hours check
        if (this.enableWorkingHours) {
            const currentHour = new Date().getHours();
            if (currentHour < this.startTime || currentHour >= this.endTime) {
                console.log('Outside working hours, skipping notification');
                return;
            }
        }

        await this.showStandUpNotification();
        this.updateBadge();
    }

    async showStandUpNotification() {
        const messages = {
            friendly: [
                "Time to stand up and stretch! 🧘‍♂️",
                "Take a movement break — your body will thank you! 💪",
                "Stand up time! Get that blood flowing! 🏃‍♂️",
                "Stretch break! Stand up and reach for the sky! ⭐",
                "Movement moment! Stand up and take a deep breath! 🌬️",
                "Time for a healthy break! Stand and move around! 🚶‍♀️"
            ],
            professional: [
                "Reminder: Stand up for better health",
                "Time for your scheduled movement break",
                "Health break — please stand and stretch",
                "Posture check: Time to stand briefly",
                "Scheduled stand-up break reminder"
            ],
            motivational: [
                "ENERGY BOOST TIME! Stand up and power through! ⚡",
                "You're crushing it! Time to stand and celebrate! 🎉",
                "Movement = Motivation! Let's go! 💥",
                "Level up your energy! Stand now! 🎮",
                "POWER UP! Stand and conquer! 💪⚡"
            ]
        };

        const style = this.notificationStyle || 'friendly';
        const styleMessages = messages[style] || messages.friendly;
        const randomMessage = styleMessages[Math.floor(Math.random() * styleMessages.length)];

        try {
            await chrome.notifications.create('standupReminder', {
                type: 'basic',
                iconUrl: 'icons/icon128.png',
                title: 'StandUp Clock Reminder',
                message: randomMessage,
                buttons: [
                    { title: 'I Stood Up! ✅' },
                    { title: 'Snooze 15min ⏰' }
                ],
                requireInteraction: true,
                priority: 2
            });

            console.log('Notification shown');

            // Auto-clear after 30 seconds
            setTimeout(() => {
                chrome.notifications.clear('standupReminder');
            }, 30000);

        } catch (error) {
            console.error('Error showing notification:', error);
        }
    }

    updateBadge() {
        if (this.isActive) {
            // Show today's count as badge
            const text = this.stats.today > 0 ? this.stats.today.toString() : '!';
            chrome.action.setBadgeText({ text });
            chrome.action.setBadgeBackgroundColor({ color: '#00c3ed' });
        } else {
            chrome.action.setBadgeText({ text: '' });
        }
    }

    async handleToggleReminders(isActive) {
        this.isActive = isActive;
        await this.saveSettings();

        if (isActive) {
            this.setupReminders();
        } else {
            chrome.alarms.clear('standupReminder');
        }

        this.updateBadge();
        console.log(`Reminders ${isActive ? 'activated' : 'paused'}`);
    }

    async handleUpdateInterval(interval) {
        this.reminderInterval = interval;
        await this.saveSettings();

        if (this.isActive) {
            this.setupReminders();
        }

        console.log(`Reminder interval updated to ${interval} minutes`);
    }

    async handleSnoozeReminders(snoozeUntil) {
        this.snoozeUntil = snoozeUntil;
        await this.saveSettings();
        console.log(`Reminders snoozed until ${new Date(snoozeUntil)}`);
    }

    async handleRecordStandUp(timestamp) {
        this.lastStandUp = timestamp;
        this.snoozeUntil = null;

        // Single source of truth for stats
        this.stats.today += 1;
        this.stats.week += 1;
        this.stats.total += 1;

        // Update daily history
        this.updateDailyHistory();

        // Update streak
        this.updateStreak();

        await this.saveSettings();

        // Clear any reminder notification
        chrome.notifications.clear('standupReminder');

        // Show success notification
        try {
            chrome.notifications.create('standupSuccess', {
                type: 'basic',
                iconUrl: 'icons/icon128.png',
                title: 'Great Job! 🎉',
                message: `Stand-up recorded! Total today: ${this.stats.today}`,
                priority: 1
            });

            setTimeout(() => {
                chrome.notifications.clear('standupSuccess');
            }, 3000);
        } catch (e) {
            console.error('Error showing success notification:', e);
        }

        // Update badge
        this.updateBadge();

        // Notify popup if open
        try {
            chrome.runtime.sendMessage({
                action: 'statsUpdated',
                stats: this.stats
            });
        } catch (e) {
            // Popup might not be open
        }

        console.log('Stand-up recorded:', { timestamp, stats: this.stats });
    }

    updateDailyHistory() {
        const todayStr = this.getTodayString();

        const todayEntry = this.dailyHistory.find(e => e.date === todayStr);
        if (todayEntry) {
            todayEntry.count = this.stats.today;
        } else {
            this.dailyHistory.push({ date: todayStr, count: this.stats.today });
        }

        // Keep last 30 days only
        if (this.dailyHistory.length > 30) {
            this.dailyHistory = this.dailyHistory.slice(-30);
        }
    }

    updateStreak() {
        const today = new Date();
        let streak = 0;

        for (let i = 0; i <= 365; i++) {
            const checkDate = new Date(today);
            checkDate.setDate(today.getDate() - i);
            const dateStr = this.dateToString(checkDate);

            const entry = this.dailyHistory.find(e => e.date === dateStr);
            if (entry && entry.count > 0) {
                streak++;
            } else if (i > 0) {
                // Allow today to have 0 if we're building from yesterday
                break;
            } else {
                // Today has 0, but we just recorded, so it should have ≥1
                // If somehow it's 0, break
                break;
            }
        }

        this.streak = streak;
    }

    async handleDailyReset() {
        const today = this.getTodayString();

        if (today !== this.lastResetDate) {
            console.log('Performing daily reset');

            // Save yesterday's count to history before resetting
            this.updateDailyHistory();

            this.stats.today = 0;
            this.lastResetDate = today;
            await this.saveSettings();

            this.updateBadge();
        }
    }

    async handleWeeklyReset() {
        const weekStart = this.getWeekStartString();

        if (weekStart !== this.weekStartDate) {
            console.log('Performing weekly reset');
            this.stats.week = 0;
            this.weekStartDate = weekStart;
            await this.saveSettings();
        }
    }

    getTodayString() {
        const today = new Date();
        return this.dateToString(today);
    }

    getWeekStartString() {
        const today = new Date();
        const startOfWeek = new Date(today);
        startOfWeek.setDate(today.getDate() - today.getDay());
        return this.dateToString(startOfWeek);
    }

    dateToString(date) {
        return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
    }
}

// Initialize
const standUpClock = new StandUpClockBackground();

// Handle installation
chrome.runtime.onInstalled.addListener((details) => {
    console.log('StandUp Clock Extension installed/updated');

    if (details.reason === 'install') {
        chrome.notifications.create('welcome', {
            type: 'basic',
            iconUrl: 'icons/icon128.png',
            title: 'Welcome to StandUp Clock! 🎉',
            message: 'Your health reminder is now active. Click the icon to customize settings.',
            priority: 2
        });

        setTimeout(() => {
            chrome.runtime.openOptionsPage();
        }, 2000);
    }

    standUpClock.updateBadge();
});

// Handle startup
chrome.runtime.onStartup.addListener(() => {
    console.log('StandUp Clock Extension started');
    standUpClock.init();
});