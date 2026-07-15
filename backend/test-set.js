const { VALID_LEAVE_TYPES } = require('./middleware/sanitization');
const fs = require('fs');

const content = fs.readFileSync('./middleware/sanitization.js', 'utf8');
const lines = content.split('\n');
const startIndex = lines.findIndex(l => l.includes('const VALID_LEAVE_TYPES'));
let endIndex = -1;
for (let i = startIndex; i < lines.length; i++) {
  if (lines[i].includes(']);')) {
    endIndex = i;
    break;
  }
}
console.log(lines.slice(startIndex, endIndex + 1).join('\n'));
