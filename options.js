// StandUp Clock Extension - Options Page JavaScript
// Fixed: key mismatch (enableReminders vs isActive), added charts, streaks, achievements

class StandUpClockOptions {
    constructor() {
        this.settings = {
            reminderInterval: 60,
            isActive: true,
            enableWorkingHours: false,
            startTime: 9,
            endTime: 17,
            notificationStyle: 'friendly'
        };

        this.stats = {
            today: 0,
            week: 0,
            total: 0
        };

        this.dailyHistory = [];
        this.streak = 0;

        this.dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

        this.init();
    }

    async init() {
        await this.loadSettings();
        this.setupEventListeners();
        this.updateUI();
        this.renderBarChart();
        this.renderAchievements();
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get([
                'reminderInterval',
                'isActive',
                'enableWorkingHours',
                'startTime',
                'endTime',
                'notificationStyle',
                'stats',
                'dailyHistory',
                'streak'
            ]);

            this.settings = {
                reminderInterval: result.reminderInterval || 60,
                isActive: result.isActive !== false,
                enableWorkingHours: result.enableWorkingHours || false,
                startTime: result.startTime || 9,
                endTime: result.endTime || 17,
                notificationStyle: result.notificationStyle || 'friendly'
            };

            this.stats = result.stats || { today: 0, week: 0, total: 0 };
            this.dailyHistory = result.dailyHistory || [];
            this.streak = result.streak || 0;

        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    async saveSettings() {
        try {
            // Save all settings with unified keys
            await chrome.storage.sync.set({
                reminderInterval: this.settings.reminderInterval,
                isActive: this.settings.isActive,
                enableWorkingHours: this.settings.enableWorkingHours,
                startTime: this.settings.startTime,
                endTime: this.settings.endTime,
                notificationStyle: this.settings.notificationStyle
            });

            // Notify background
            chrome.runtime.sendMessage({
                action: 'updateInterval',
                interval: this.settings.reminderInterval
            });

            chrome.runtime.sendMessage({
                action: 'toggleReminders',
                isActive: this.settings.isActive
            });

            chrome.runtime.sendMessage({
                action: 'updateWorkingHours',
                enableWorkingHours: this.settings.enableWorkingHours,
                startTime: this.settings.startTime,
                endTime: this.settings.endTime
            });

            this.showSuccessMessage();

        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    setupEventListeners() {
        // Interval input
        const intervalInput = document.getElementById('reminderInterval');
        intervalInput.addEventListener('change', (e) => {
            const value = parseInt(e.target.value);
            if (value >= 5 && value <= 180) {
                this.settings.reminderInterval = value;
                this.updatePresetButtons(value);
            }
        });

        // Preset buttons
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const minutes = parseInt(e.target.dataset.minutes);
                this.settings.reminderInterval = minutes;
                intervalInput.value = minutes;
                this.updatePresetButtons(minutes);
            });
        });

        // Enable reminders
        document.getElementById('enableReminders').addEventListener('change', (e) => {
            this.settings.isActive = e.target.checked;
        });

        // Working hours toggle
        document.getElementById('enableWorkingHours').addEventListener('change', (e) => {
            this.settings.enableWorkingHours = e.target.checked;
            this.toggleWorkingHoursContent(e.target.checked);
        });

        // Time selectors
        document.getElementById('startTime').addEventListener('change', (e) => {
            this.settings.startTime = parseInt(e.target.value);
        });

        document.getElementById('endTime').addEventListener('change', (e) => {
            this.settings.endTime = parseInt(e.target.value);
        });

        // Notification style selector
        document.querySelectorAll('.style-option').forEach(option => {
            option.addEventListener('click', () => {
                document.querySelectorAll('.style-option').forEach(o => o.classList.remove('selected'));
                option.classList.add('selected');
                this.settings.notificationStyle = option.dataset.style;
            });
        });

        // Save button
        document.getElementById('saveSettings').addEventListener('click', () => {
            this.saveSettings();
        });

        // Reset stats button
        document.getElementById('resetStats').addEventListener('click', () => {
            this.resetStats();
        });

        // Keyboard shortcut
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.saveSettings();
            }
        });
    }

    updateUI() {
        // Set values
        document.getElementById('reminderInterval').value = this.settings.reminderInterval;
        document.getElementById('enableReminders').checked = this.settings.isActive;
        document.getElementById('enableWorkingHours').checked = this.settings.enableWorkingHours;
        document.getElementById('startTime').value = this.settings.startTime;
        document.getElementById('endTime').value = this.settings.endTime;

        this.updatePresetButtons(this.settings.reminderInterval);
        this.toggleWorkingHoursContent(this.settings.enableWorkingHours);

        // Notification style
        document.querySelectorAll('.style-option').forEach(option => {
            option.classList.toggle('selected', option.dataset.style === this.settings.notificationStyle);
        });

        // Stats
        document.getElementById('lifetimeCount').textContent = this.stats.total.toLocaleString();
        document.getElementById('streakCount').textContent = this.streak + 'D';
    }

    updatePresetButtons(selectedMinutes) {
        document.querySelectorAll('.preset-btn').forEach(btn => {
            const minutes = parseInt(btn.dataset.minutes);
            btn.classList.toggle('active', minutes === selectedMinutes);
        });
    }

    toggleWorkingHoursContent(enabled) {
        const content = document.getElementById('workingHoursContent');
        if (enabled) {
            content.classList.add('open');
        } else {
            content.classList.remove('open');
        }
    }

    renderBarChart() {
        const chart = document.getElementById('barChart');
        if (!chart) return;

        chart.innerHTML = '';

        const today = new Date();
        const todayDay = today.getDay(); // 0 = Sunday

        // Build 7-day data: Sunday to Saturday
        const weekData = this.getWeekData();

        weekData.forEach((count, i) => {
            const col = document.createElement('div');
            col.className = 'bar-col';

            const track = document.createElement('div');
            track.className = 'bar-track';

            const fill = document.createElement('div');
            const maxCount = Math.max(...weekData.filter(c => c > 0), 1);
            const heightPercent = count > 0 ? Math.max((count / maxCount) * 100, 8) : 0;

            fill.className = 'bar-fill';

            if (i === todayDay) {
                fill.classList.add('today-bar');
            } else if (i > todayDay) {
                fill.classList.add('future-bar');
            }

            fill.style.height = heightPercent + '%';
            track.appendChild(fill);

            const label = document.createElement('span');
            label.className = 'bar-label';
            if (i === todayDay) label.classList.add('today-label');
            label.textContent = this.dayLabels[i];

            col.appendChild(track);
            col.appendChild(label);
            chart.appendChild(col);
        });

        // Weekly change badge
        const weeklyBadge = document.getElementById('weeklyChange');
        const thisWeekTotal = weekData.reduce((a, b) => a + b, 0);
        if (weeklyBadge) {
            weeklyBadge.textContent = `${thisWeekTotal} this week`;
        }
    }

    getWeekData() {
        // Get counts per day of week from dailyHistory
        // dailyHistory format: [{ date: "YYYY-MM-DD", count: N }, ...]
        const today = new Date();
        const sunday = new Date(today);
        sunday.setDate(today.getDate() - today.getDay());
        sunday.setHours(0, 0, 0, 0);

        const data = [0, 0, 0, 0, 0, 0, 0];

        this.dailyHistory.forEach(entry => {
            const entryDate = new Date(entry.date + 'T00:00:00');
            if (entryDate >= sunday) {
                const day = entryDate.getDay();
                data[day] = entry.count;
            }
        });

        // Ensure today's count is reflected
        data[today.getDay()] = Math.max(data[today.getDay()], this.stats.today);

        return data;
    }

    renderAchievements() {
        const container = document.getElementById('achievementBadges');
        if (!container) return;

        const achievements = [
            { icon: 'workspace_premium', earned: this.stats.total >= 10,  style: 'earned-primary' },
            { icon: 'star',              earned: this.stats.total >= 50,  style: 'earned-tertiary', fill: true },
            { icon: 'emoji_events',      earned: this.stats.total >= 100, style: 'earned-primary' },
            { icon: 'military_tech',     earned: this.streak >= 7,        style: 'earned-tertiary' },
            { icon: 'diamond',           earned: this.streak >= 30,       style: 'earned-primary' }
        ];

        container.innerHTML = '';
        achievements.forEach(a => {
            const badge = document.createElement('div');
            badge.className = `badge ${a.earned ? a.style : 'locked'}`;

            const icon = document.createElement('span');
            icon.className = 'material-symbols-outlined';
            icon.textContent = a.earned ? a.icon : 'lock';
            if (a.fill && a.earned) {
                icon.style.fontVariationSettings = "'FILL' 1";
            }

            badge.appendChild(icon);
            container.appendChild(badge);
        });
    }

    showSuccessMessage() {
        const toast = document.getElementById('successToast');
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    async resetStats() {
        if (confirm('Are you sure you want to reset all statistics? This cannot be undone.')) {
            this.stats = { today: 0, week: 0, total: 0 };
            this.dailyHistory = [];
            this.streak = 0;

            await chrome.storage.sync.set({
                stats: this.stats,
                dailyHistory: this.dailyHistory,
                streak: this.streak
            });

            this.updateUI();
            this.renderBarChart();
            this.renderAchievements();
            this.showSuccessMessage();
        }
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    const options = new StandUpClockOptions();
    window.standUpOptions = options;
});
