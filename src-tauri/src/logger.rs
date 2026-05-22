use crate::models::LogEntry;
use chrono::Utc;
use std::sync::Mutex;

#[derive(Default)]
pub struct AppLogger {
    entries: Mutex<Vec<LogEntry>>,
}

impl AppLogger {
    pub fn log(&self, level: impl Into<String>, message: impl Into<String>) {
        let entry = LogEntry {
            level: level.into(),
            message: message.into(),
            timestamp: Utc::now().to_rfc3339(),
        };
        if let Ok(mut entries) = self.entries.lock() {
            entries.push(entry);
        }
    }

    pub fn entries(&self) -> Vec<LogEntry> {
        self.entries.lock().map(|entries| entries.clone()).unwrap_or_default()
    }

    pub fn export_text(&self) -> String {
        self.entries()
            .into_iter()
            .map(|entry| format!("[{}] {} {}", entry.timestamp, entry.level, entry.message))
            .collect::<Vec<_>>()
            .join("\n")
    }
}
