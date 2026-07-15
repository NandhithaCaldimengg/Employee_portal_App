const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function findFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      findFiles(filePath, fileList);
    } else if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
      fileList.push(filePath);
    }
  }
  return fileList;
}

const allFiles = findFiles(srcDir);

for (const filePath of allFiles) {
  let content = fs.readFileSync(filePath, 'utf-8');
  
  if (content.includes('const COLORS = {') && content.includes('StyleSheet.create')) {
    // 1. Remove const COLORS = { ... }; block
    const colorsRegex = /const COLORS\s*=\s*{[\s\S]*?};/g;
    content = content.replace(colorsRegex, '');
    
    // 2. Add import for useTheme
    if (!content.includes('import { useTheme }')) {
      const depth = filePath.replace(srcDir, '').split(path.sep).length - 2;
      const relativePath = depth <= 0 ? './context/ThemeContext' : '../'.repeat(depth) + 'context/ThemeContext';
      content = content.replace(/(import React.*?;\n)/, `$1import { useTheme } from '${relativePath}';\n`);
    }

    // 3. Find functional component name and inject useTheme
    // This is tricky. Let's just find "const XYZ = (" or "const XYZ: React.FC = ("
    const componentRegex = /const\s+([A-Z][a-zA-Z0-9_]*)\s*(?::\s*React\.FC(?:<[^>]+>)?\s*)?=\s*(?:\([^)]*\)|[a-zA-Z0-9_]+)\s*=>\s*{/g;
    
    // We only want to inject in components that start with uppercase letter
    content = content.replace(componentRegex, (match, p1) => {
      return `${match}\n  const { colors: COLORS } = useTheme();\n  const styles = getStyles(COLORS);\n`;
    });

    // 4. Transform StyleSheet.create
    // Find const styles = StyleSheet.create({ ... });
    // And convert to const getStyles = (COLORS: any) => StyleSheet.create({ ... });
    const stylesRegex = /const styles = StyleSheet\.create\({/g;
    content = content.replace(stylesRegex, 'const getStyles = (COLORS: any) => StyleSheet.create({');

    // Remove the original styles declaration from inside the component if any (we already injected it via componentRegex)
    // Wait, the component might already use `styles`. We defined `const styles = getStyles(COLORS);` at the top of the component.
    // What if `COLORS` is used in render? We aliased `const { colors: COLORS } = useTheme();` so `COLORS.xyz` still works!
    
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log('Refactored', filePath);
  }
}

console.log('Done');
