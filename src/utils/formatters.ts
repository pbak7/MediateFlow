/**
 * Capitalize the first letter of each word in a name
 * Handles hyphenated surnames and multiple names
 * 
 * Examples:
 * - "john smith" → "John Smith"
 * - "mary anne jones-parker" → "Mary Anne Jones-Parker"
 * - "o'brien" → "O'Brien"
 */
export function capitalizeName(name: string): string {
  if (!name) return '';
  
  return name
    .trim()
    .split(' ')
    .map(word => {
      // Handle hyphenated names
      if (word.includes('-')) {
        return word
          .split('-')
          .map(part => capitalizeWord(part))
          .join('-');
      }
      // Handle apostrophes (O'Brien, D'Angelo, etc.)
      if (word.includes("'")) {
        return word
          .split("'")
          .map(part => capitalizeWord(part))
          .join("'");
      }
      return capitalizeWord(word);
    })
    .join(' ');
}

/**
 * Capitalize a single word
 */
function capitalizeWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Format a date to a readable string
 */
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

/**
 * Format a date to show time
 */
export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Format a due date as a relative time string with color coding
 * Returns an object with text and color for styling
 */
export function formatDueDate(dueDate: Date | string): { 
  text: string; 
  color: string;
  isUrgent: boolean;
} {
  const due = typeof dueDate === 'string' ? new Date(dueDate) : dueDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);
  
  const diffTime = dueDay.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return {
      text: absDays === 1 ? 'Overdue by 1 day' : `Overdue by ${absDays} days`,
      color: '#dc2626', // Red
      isUrgent: true
    };
  } else if (diffDays === 0) {
    return {
      text: 'Due today',
      color: '#ea580c', // Orange
      isUrgent: true
    };
  } else if (diffDays === 1) {
    return {
      text: 'Due tomorrow',
      color: '#f59e0b', // Amber
      isUrgent: true
    };
  } else if (diffDays <= 3) {
    return {
      text: `Due in ${diffDays} days`,
      color: '#f59e0b', // Amber
      isUrgent: true
    };
  } else if (diffDays <= 7) {
    return {
      text: `Due in ${diffDays} days`,
      color: '#3b82f6', // Blue
      isUrgent: false
    };
  } else {
    return {
      text: `Due in ${diffDays} days`,
      color: '#6b7280', // Gray
      isUrgent: false
    };
  }
}



