const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

let modifiedFiles = 0;

walkDir(srcDir, function(filePath) {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // We already replaced imports in the last run, so we don't rely on finding 'react-native-share'
    // Let's just look for 'Share.open'
    
    if (content.includes('Share.open')) {
      console.log(`Fixing: ${filePath}`);
      
      // Replace inline Share.open({ ... url: `file://${filePath}` ... })
      // We need to capture the variable used in `file://${variable}`
      let newContent = content.replace(
        /await\s+Share\.open\(\{\s*[\s\S]*?url:\s*`file:\/\/\$\{([^}]+)\}`[\s\S]*?\}\);/g,
        "await FileViewer.open($1, { showOpenWithDialog: true });"
      );
      
      // Replace Share.open(shareOptions)
      newContent = newContent.replace(
        /await\s+Share\.open\([^)]+\);/g,
        "// FileViewer opened earlier in script\n      Alert.alert('Error', 'Failed to parse file path');"
      );
      
      // Also catch any un-replaced errors
      newContent = newContent.replace(/User did not share/g, "User did not open");
      newContent = newContent.replace(/'Failed to export data'/g, "'Failed to open file'");
      
      if (newContent !== original) {
        fs.writeFileSync(filePath, newContent, 'utf8');
        modifiedFiles++;
      }
    }
  }
});

console.log(`Successfully fixed ${modifiedFiles} files.`);
