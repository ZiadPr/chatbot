// وحدة التقارير - مهامي PWA
// تطوير: زياد يحيى زكريا - فريق ZIADPWA

class ReportsManager {
    constructor() {
        this.tasks = [];
        this.achievements = [];
    }

    // تحميل البيانات
    loadData() {
        this.tasks = JSON.parse(localStorage.getItem('mahamey_tasks') || '[]');
        this.achievements = JSON.parse(localStorage.getItem('mahamey_achievements') || '[]');
    }

    // تقرير المهام اليومي
    getDailyReport(date = new Date()) {
        this.loadData();
        const dateStr = this.formatDate(date);
        
        const dayTasks = this.tasks.filter(t => t.date === dateStr);
        const completed = dayTasks.filter(t => t.status === 'completed');
        const pending = dayTasks.filter(t => t.status === 'pending');
        const inProgress = dayTasks.filter(t => t.status === 'in-progress');

        return {
            date: dateStr,
            total: dayTasks.length,
            completed: completed.length,
            pending: pending.length,
            inProgress: inProgress.length,
            completionRate: dayTasks.length ? Math.round((completed.length / dayTasks.length) * 100) : 0,
            tasks: dayTasks
        };
    }

    // تقرير المهام الأسبوعي
    getWeeklyReport(startDate = new Date()) {
        this.loadData();
        const weekStart = new Date(startDate);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        
        const days = [];
        for (let i = 0; i < 7; i++) {
            const day = new Date(weekStart);
            day.setDate(day.getDate() + i);
            days.push(this.getDailyReport(day));
        }

        const totalTasks = days.reduce((sum, d) => sum + d.total, 0);
        const totalCompleted = days.reduce((sum, d) => sum + d.completed, 0);

        return {
            weekStart: this.formatDate(weekStart),
            weekEnd: this.formatDate(new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000)),
            days: days,
            totalTasks: totalTasks,
            totalCompleted: totalCompleted,
            averageCompletionRate: totalTasks ? Math.round((totalCompleted / totalTasks) * 100) : 0
        };
    }

    // تقرير المهام الشهري
    getMonthlyReport(year, month) {
        this.loadData();
        const startDate = new Date(year, month, 1);
        const endDate = new Date(year, month + 1, 0);
        
        const monthTasks = this.tasks.filter(t => {
            const taskDate = new Date(t.date);
            return taskDate >= startDate && taskDate <= endDate;
        });

        const byPriority = {
            high: monthTasks.filter(t => t.priority === 'high').length,
            medium: monthTasks.filter(t => t.priority === 'medium').length,
            low: monthTasks.filter(t => t.priority === 'low').length
        };

        const byStatus = {
            completed: monthTasks.filter(t => t.status === 'completed').length,
            pending: monthTasks.filter(t => t.status === 'pending').length,
            inProgress: monthTasks.filter(t => t.status === 'in-progress').length
        };

        return {
            month: month + 1,
            year: year,
            totalTasks: monthTasks.length,
            byPriority: byPriority,
            byStatus: byStatus,
            completionRate: monthTasks.length ? Math.round((byStatus.completed / monthTasks.length) * 100) : 0
        };
    }

    // تقرير KPI
    getKPIReport(startDate, endDate) {
        this.loadData();
        const start = new Date(startDate);
        const end = new Date(endDate);

        const periodTasks = this.tasks.filter(t => {
            const taskDate = new Date(t.date);
            return taskDate >= start && taskDate <= end;
        });

        const completed = periodTasks.filter(t => t.status === 'completed');
        const onTime = completed.filter(t => {
            if (!t.dueDate) return true;
            return new Date(t.completedAt) <= new Date(t.dueDate);
        });

        // حساب متوسط وقت الإنجاز
        let avgCompletionTime = 0;
        if (completed.length > 0) {
            const totalTime = completed.reduce((sum, t) => {
                if (t.createdAt && t.completedAt) {
                    return sum + (new Date(t.completedAt) - new Date(t.createdAt));
                }
                return sum;
            }, 0);
            avgCompletionTime = Math.round(totalTime / completed.length / (1000 * 60 * 60)); // بالساعات
        }

        return {
            period: {
                start: this.formatDate(start),
                end: this.formatDate(end)
            },
            kpis: {
                totalTasks: periodTasks.length,
                completedTasks: completed.length,
                completionRate: periodTasks.length ? Math.round((completed.length / periodTasks.length) * 100) : 0,
                onTimeRate: completed.length ? Math.round((onTime.length / completed.length) * 100) : 0,
                avgCompletionTime: avgCompletionTime,
                productivity: this.calculateProductivity(periodTasks)
            }
        };
    }

    // حساب الإنتاجية
    calculateProductivity(tasks) {
        if (tasks.length === 0) return 0;
        
        const completed = tasks.filter(t => t.status === 'completed');
        const highPriorityCompleted = completed.filter(t => t.priority === 'high').length;
        const mediumPriorityCompleted = completed.filter(t => t.priority === 'medium').length;
        const lowPriorityCompleted = completed.filter(t => t.priority === 'low').length;

        // وزن الأولويات
        const weightedScore = (highPriorityCompleted * 3) + (mediumPriorityCompleted * 2) + lowPriorityCompleted;
        const maxScore = tasks.length * 3;

        return Math.round((weightedScore / maxScore) * 100);
    }

    // تقرير الإنجازات
    getAchievementsReport() {
        this.loadData();
        
        const totalAchievements = this.achievements.length;
        const sharedAchievements = this.achievements.filter(a => a.shared).length;
        
        const byCategory = {};
        this.achievements.forEach(a => {
            const cat = a.category || 'عام';
            byCategory[cat] = (byCategory[cat] || 0) + 1;
        });

        return {
            total: totalAchievements,
            shared: sharedAchievements,
            byCategory: byCategory,
            recent: this.achievements.slice(-10).reverse()
        };
    }

    // تصدير التقرير كـ JSON
    exportAsJSON(report, filename) {
        const dataStr = JSON.stringify(report, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        this.downloadFile(blob, `${filename}.json`);
    }

    // تصدير التقرير كـ CSV
    exportAsCSV(data, filename) {
        if (!Array.isArray(data) || data.length === 0) return;

        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(','),
            ...data.map(row => headers.map(h => `"${row[h] || ''}"`).join(','))
        ].join('\n');

        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
        this.downloadFile(blob, `${filename}.csv`);
    }

    // تصدير التقرير كـ HTML
    exportAsHTML(report, title) {
        const html = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
        body { font-family: 'Cairo', sans-serif; padding: 20px; background: #f5f5f5; }
        .report { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #6366f1; text-align: center; }
        .stat { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        .stat-label { color: #666; }
        .stat-value { font-weight: bold; color: #333; }
        .footer { text-align: center; margin-top: 30px; color: #999; font-size: 12px; }
    </style>
</head>
<body>
    <div class="report">
        <h1>${title}</h1>
        <div class="content">
            ${this.generateHTMLContent(report)}
        </div>
        <div class="footer">
            <p>تم إنشاء هذا التقرير بواسطة تطبيق مهامي</p>
            <p>تطوير: زياد يحيى زكريا - فريق ZIADPWA</p>
        </div>
    </div>
</body>
</html>`;

        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        this.downloadFile(blob, `${title}.html`);
    }

    // توليد محتوى HTML
    generateHTMLContent(obj, level = 0) {
        let html = '';
        for (const [key, value] of Object.entries(obj)) {
            if (typeof value === 'object' && value !== null) {
                if (Array.isArray(value)) {
                    html += `<h${Math.min(level + 2, 6)}>${this.translateKey(key)}</h${Math.min(level + 2, 6)}>`;
                    html += '<ul>';
                    value.forEach(item => {
                        if (typeof item === 'object') {
                            html += `<li>${this.generateHTMLContent(item, level + 1)}</li>`;
                        } else {
                            html += `<li>${item}</li>`;
                        }
                    });
                    html += '</ul>';
                } else {
                    html += `<h${Math.min(level + 2, 6)}>${this.translateKey(key)}</h${Math.min(level + 2, 6)}>`;
                    html += this.generateHTMLContent(value, level + 1);
                }
            } else {
                html += `<div class="stat"><span class="stat-label">${this.translateKey(key)}</span><span class="stat-value">${value}</span></div>`;
            }
        }
        return html;
    }

    // ترجمة المفاتيح
    translateKey(key) {
        const translations = {
            date: 'التاريخ',
            total: 'الإجمالي',
            completed: 'مكتمل',
            pending: 'معلق',
            inProgress: 'قيد التنفيذ',
            completionRate: 'نسبة الإنجاز',
            tasks: 'المهام',
            weekStart: 'بداية الأسبوع',
            weekEnd: 'نهاية الأسبوع',
            totalTasks: 'إجمالي المهام',
            totalCompleted: 'إجمالي المكتمل',
            averageCompletionRate: 'متوسط نسبة الإنجاز',
            month: 'الشهر',
            year: 'السنة',
            byPriority: 'حسب الأولوية',
            byStatus: 'حسب الحالة',
            high: 'عالية',
            medium: 'متوسطة',
            low: 'منخفضة',
            period: 'الفترة',
            start: 'البداية',
            end: 'النهاية',
            kpis: 'مؤشرات الأداء',
            completedTasks: 'المهام المكتملة',
            onTimeRate: 'نسبة الإنجاز في الوقت',
            avgCompletionTime: 'متوسط وقت الإنجاز (ساعات)',
            productivity: 'الإنتاجية',
            shared: 'مشاركة',
            byCategory: 'حسب الفئة',
            recent: 'الأخيرة',
            title: 'العنوان',
            description: 'الوصف',
            status: 'الحالة',
            priority: 'الأولوية',
            dueDate: 'تاريخ الاستحقاق',
            createdAt: 'تاريخ الإنشاء'
        };
        return translations[key] || key;
    }

    // تحميل الملف
    downloadFile(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // تنسيق التاريخ
    formatDate(date) {
        return date.toISOString().split('T')[0];
    }

    // طباعة التقرير
    printReport(report, title) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>${title}</title>
    <style>
        body { font-family: 'Cairo', Arial, sans-serif; padding: 20px; }
        h1 { color: #6366f1; text-align: center; }
        .stat { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        @media print {
            body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
    </style>
</head>
<body>
    <h1>${title}</h1>
    ${this.generateHTMLContent(report)}
    <script>window.onload = function() { window.print(); }</script>
</body>
</html>`);
        printWindow.document.close();
    }
}

// تصدير الوحدة
window.ReportsManager = ReportsManager;
