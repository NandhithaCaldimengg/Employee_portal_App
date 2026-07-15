const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src', 'screens', 'Timesheet', 'TimesheetScreen.tsx');
let content = fs.readFileSync(filePath, 'utf8');

// Replace column widths
content = content.replace(/width: 140/g, 'width: 220');
content = content.replace(/width: 150/g, 'width: 220');

fs.writeFileSync(filePath, content);
console.log('Successfully updated column widths.');
