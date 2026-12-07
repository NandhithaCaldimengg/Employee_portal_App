const fs = require('fs');
try {
    const content = fs.readFileSync('adb_crash.txt', 'utf8');
    const lines = content.split('\n');
    console.log('Total lines in adb_crash.txt:', lines.length);
    
    // Filter lines containing our app package, Fatal, Exception, Error, AndroidRuntime
    const filtered = lines.filter(l => 
        /caldim|employeedashboard|Fatal|Exception|AndroidRuntime/i.test(l)
    );
    
    fs.writeFileSync('adb_crash_extracted.txt', filtered.slice(-200).join('\n'), 'utf8');
    console.log('Successfully wrote to adb_crash_extracted.txt');
} catch (e) {
    console.error('Error:', e);
}
