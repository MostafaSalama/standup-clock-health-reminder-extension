// StandUp Clock Extension - Popup JavaScript
// Fixed: stats double-counting, window.popup reference, proper state restoration

class StandUpClockPopup {
    constructor() {
        this.isRemindersActive = true;
        this.nextReminderTime = null;
        this.updateInterval = null;
        this.reminderInterval = 60;
        this.lastStandUp = Date.now();
        this.snoozeUntil = null;
        this.stats = {
            today: 0,
            week: 0,
            total: 0
        };

        this.healthTips = [
            "Standing for 2-3 minutes every hour can improve circulation and reduce back strain!",
            "Take a short walk during your break to boost energy and creativity.",
            "Simple stretches while standing can help prevent muscle stiffness.",
            "Standing meetings can increase productivity and engagement.",
            "Regular movement breaks can improve focus and reduce eye strain.",
            "Deep breathing while standing can help reduce stress and tension.",
            "Standing and moving helps prevent the negative effects of prolonged sitting.",
            "A quick 2-minute movement break can boost your metabolism.",
            "Standing reminders help maintain better posture throughout the day.",
            "Regular breaks improve blood flow and reduce the risk of blood clots.",
            "Micro-breaks of 30 seconds can reset your focus and prevent fatigue.",
            "Walking 250 steps per hour can significantly improve your health markers."
        ];

        this.init();
    }

    async init() {
        this.initializeElements();
        await this.loadData();
        this.startClockUpdates();
        this.setupEventListeners();
        this.updateReminderStatus();
        this.updateStatsDisplay();
        this.updateProgressRing();
        this.displayRandomTip();
        this.setupBackgroundCommunication();
    }

    initializeElements() {
        this.elements = {
            // Clock
            hours:            document.getElementById('hours'),
            minutes:          document.getElementById('minutes'),
            seconds:          document.getElementById('seconds'),
            period:           document.getElementById('period'),
            dayName:          document.getElementById('dayName'),
            monthName:        document.getElementById('monthName'),
            dayNum:           document.getElementById('dayNum'),
            year:             document.getElementById('year'),

            // Status
            statusBadge:      document.getElementById('statusBadge'),
            statusLabel:      document.getElementById('statusLabel'),
            statusMessage:    document.getElementById('statusMessage'),
            nextReminder:     document.getElementById('nextReminder'),
            progressRing:     document.getElementById('progressRing'),
            ringValue:        document.getElementById('ringValue'),

            // Actions
            toggleReminders:  document.getElementById('toggleReminders'),
            toggleIcon:       document.getElementById('toggleIcon'),
            toggleText:       document.getElementById('toggleText'),
            snoozeBtn:        document.getElementById('snoozeBtn'),
            standNowBtn:      document.getElementById('standNowBtn'),
            settingsBtn:      document.getElementById('settingsBtn'),

            // Stats
            todayStandUps:    document.getElementById('todayStandUps'),
            weekStandUps:     document.getElementById('weekStandUps'),
            totalStandUps:    document.getElementById('totalStandUps'),

            // Tip
            healthTip:        document.getElementById('healthTip')
        };
    }

    async loadData() {
        try {
            const result = await chrome.storage.sync.get([
                'reminderInterval',
                'isActive',
                'stats',
                'lastStandUp',
                'snoozeUntil'
            ]);

            this.reminderInterval = result.reminderInterval || 60;
            this.isRemindersActive = result.isActive !== false;
            this.stats = result.stats || { today: 0, week: 0, total: 0 };
            this.lastStandUp = result.lastStandUp || Date.now();
            this.snoozeUntil = result.snoozeUntil || null;

            // Restore toggle button state
            this.updateToggleButton();

        } catch (error) {
            console.error('Error loading data:', error);
        }
    }

    updateToggleButton() {
        if (this.isRemindersActive) {
            this.elements.toggleIcon.textContent = 'pause';
            this.elements.toggleText.textContent = 'Pause';
            this.elements.toggleReminders.className = 'action-btn primary';
        } else {
            this.elements.toggleIcon.textContent = 'play_arrow';
            this.elements.toggleText.textContent = 'Resume';
            this.elements.toggleReminders.className = 'action-btn secondary';
        }
    }

    startClockUpdates() {
        this.updateClock();
        this.updateInterval = setInterval(() => {
            this.updateClock();
            this.updateReminderStatus();
        }, 1000);
    }

    updateClock() {
        const now = new Date();

        let hours = now.getHours();
        const minutes = now.getMinutes();
        const seconds = now.getSeconds();

        const period = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;

        this.elements.hours.textContent = hours.toString().padStart(2, '0');
        this.elements.minutes.textContent = minutes.toString().padStart(2, '0');
        this.elements.seconds.textContent = seconds.toString().padStart(2, '0');
        this.elements.period.textContent = period;

        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        this.elements.dayName.textContent = days[now.getDay()];
        this.elements.monthName.textContent = months[now.getMonth()];
        this.elements.dayNum.textContent = this.addOrdinalSuffix(now.getDate());
        this.elements.year.textContent = now.getFullYear();
    }

    addOrdinalSuffix(number) {
        const suffixes = ['th', 'st', 'nd', 'rd'];
        const value = number % 100;
        return number + (suffixes[(value - 20) % 10] || suffixes[value] || suffixes[0]);
    }

    updateReminderStatus() {
        const now = Date.now();
        const badge = this.elements.statusBadge;

        if (!this.isRemindersActive) {
            badge.className = 'status-badge paused';
            this.elements.statusLabel.textContent = 'Paused';
            this.elements.statusMessage.innerHTML = 'Reminders are paused';
            return;
        }

        if (this.snoozeUntil && now < this.snoozeUntil) {
            badge.className = 'status-badge snoozed';
            this.elements.statusLabel.textContent = 'Snoozed';
            const minutesLeft = Math.ceil((this.snoozeUntil - now) / (1000 * 60));
            this.elements.statusMessage.innerHTML =
                `Snoozed — <span class="countdown">${minutesLeft} min</span> left`;
            return;
        }

        // Clear expired snooze
        if (this.snoozeUntil && now >= this.snoozeUntil) {
            this.snoozeUntil = null;
        }

        badge.className = 'status-badge active';
        this.elements.statusLabel.textContent = 'Active';

        const timeSinceLastStandUp = now - this.lastStandUp;
        const reminderIntervalMs = this.reminderInterval * 60 * 1000;
        const timeToNextReminder = reminderIntervalMs - (timeSinceLastStandUp % reminderIntervalMs);
        const minutesToNext = Math.ceil(timeToNextReminder / (1000 * 60));

        this.elements.statusMessage.innerHTML =
            `Next reminder in <span class="countdown">${minutesToNext} min</span>`;
    }

    updateStatsDisplay() {
        this.elements.todayStandUps.textContent = this.stats.today;
        this.elements.weekStandUps.textContent = this.stats.week;
        this.elements.totalStandUps.textContent = this.stats.total;
    }

    updateProgressRing() {
        const ring = this.elements.progressRing;
        const value = this.elements.ringValue;
        if (!ring || !value) return;

        const circumference = 2 * Math.PI * 38; // r=38
        const goal = 8; // daily goal
        const progress = Math.min(this.stats.today / goal, 1);
        const offset = circumference * (1 - progress);

        ring.style.strokeDasharray = circumference;
        ring.style.strokeDashoffset = offset;

        value.textContent = this.stats.today;
    }

    setupEventListeners() {
        this.elements.toggleReminders.addEventListener('click', () => {
            this.toggleReminders();
        });

        this.elements.snoozeBtn.addEventListener('click', () => {
            this.snoozeReminders(15);
        });

        this.elements.standNowBtn.addEventListener('click', () => {
            this.recordStandUp();
        });

        this.elements.settingsBtn.addEventListener('click', () => {
            chrome.runtime.openOptionsPage();
        });
    }

    async toggleReminders() {
        this.isRemindersActive = !this.isRemindersActive;
        this.updateToggleButton();

        await chrome.storage.sync.set({ isActive: this.isRemindersActive });

        chrome.runtime.sendMessage({
            action: 'toggleReminders',
            isActive: this.isRemindersActive
        });

        this.updateReminderStatus();
        this.showFeedback(this.isRemindersActive ? 'Reminders activated!' : 'Reminders paused');
    }

    async snoozeReminders(minutes) {
        this.snoozeUntil = Date.now() + (minutes * 60 * 1000);
        await chrome.storage.sync.set({ snoozeUntil: this.snoozeUntil });

        chrome.runtime.sendMessage({
            action: 'snoozeReminders',
            snoozeUntil: this.snoozeUntil
        });

        this.updateReminderStatus();
        this.showFeedback(`Snoozed for ${minutes} minutes`);
    }

    async recordStandUp() {
        // Send to background — background is the single source of truth for stats
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'recordStandUp',
                timestamp: Date.now()
            });

            // Reload stats from storage after background updates
            const result = await chrome.storage.sync.get(['stats', 'lastStandUp', 'snoozeUntil']);
            this.stats = result.stats || this.stats;
            this.lastStandUp = result.lastStandUp || this.lastStandUp;
            this.snoozeUntil = result.snoozeUntil || null;

            this.updateStatsDisplay();
            this.updateProgressRing();
            this.updateReminderStatus();

            const encouragements = [
                'Great job! 🎉', 'Keep it up! 💪', 'Excellent! 🌟',
                'Well done! 👏', 'Fantastic! ⭐', 'You rock! 🎸',
                'Amazing effort!', 'Crushing it! 🔥'
            ];
            const msg = encouragements[Math.floor(Math.random() * encouragements.length)];
            this.showFeedback(msg);
            this.displayRandomTip();

        } catch (error) {
            console.error('Error recording stand-up:', error);
        }
    }

    displayRandomTip() {
        const tip = this.healthTips[Math.floor(Math.random() * this.healthTips.length)];
        this.elements.healthTip.textContent = tip;
    }

    showFeedback(message) {
        // Remove any existing toasts
        document.querySelectorAll('.feedback-toast').forEach(el => el.remove());

        const toast = document.createElement('div');
        toast.className = 'feedback-toast';
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 3200);
    }

    setupBackgroundCommunication() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            switch (message.action) {
                case 'reminderTriggered':
                    this.updateReminderStatus();
                    break;
                case 'statsUpdated':
                    this.stats = message.stats;
                    this.updateStatsDisplay();
                    this.updateProgressRing();
                    break;
            }
        });
    }

    destroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
    }
}

// Initialize
let popup;
document.addEventListener('DOMContentLoaded', () => {
    popup = new StandUpClockPopup();
    window.popup = popup;
});

window.addEventListener('beforeunload', () => {
    if (popup) popup.destroy();
});