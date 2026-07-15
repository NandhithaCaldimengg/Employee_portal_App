const fs = require('fs');
const path = require('path');
const glob = require('glob');

const files = glob.sync('src/screens/**/*.tsx', { cwd: 'c:/apps/Employee_Dashboard_Android-main/frontend', absolute: true });
let totalReplaced = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let originalContent = content;
  
  // Replace height: 40/45/50 in Picker style with minHeight: 50
  // Or just remove height. If it's something like style={{ height: 45, color: ... }}
  // Let's replace it with minHeight: 55 to be safe across all platforms without making it collapse.
  content = content.replace(/(<Picker[^>]*style=\{[^}]*)height:\s*(?:40|45|48|50),?\s*/g, '\$1minHeight: 55, ');
  
  // Also check minHeight
  content = content.replace(/(<Picker[^>]*style=\{[^}]*)minHeight:\s*(?:40|45|48|50),?\s*/g, '\$1minHeight: 55, ');

  if (content !== originalContent) {
    fs.writeFileSync(file, content);
    console.log('Updated', file);
    totalReplaced++;
  }
});
console.log('Total files updated:', totalReplaced);
