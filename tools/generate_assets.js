import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const outputDir = path.join(projectRoot, 'public', 'assets', 'blender');
const pythonScript = path.join(__dirname, 'generate_assets.py');

let blenderCmd = 'blender';
let usingWindowsBlender = false;

if (process.platform === 'win32' || process.env.WSL_DISTRO_NAME) {
    const isWsl = Boolean(process.env.WSL_DISTRO_NAME);

    const possiblePaths = isWsl
        ? [
            '/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe',
            '/mnt/c/Users/55124152/BlenderPortable/blender.exe',
            '/mnt/d/BlenderPortable/blender.exe',
            '/mnt/c/Users/55124152/Downloads/blender-4.2.1-windows-x64/blender.exe',
            '/mnt/c/Program Files/Blender Foundation/Blender 4.5/blender.exe',
            '/mnt/c/Program Files/Blender Foundation/Blender 4.2/blender.exe'
        ]
        : [
            'C:\\Users\\55124152\\Blender-portable\\blender-5.3.0-windows-x64\\blender.exe',
            'C:\\Users\\55124152\\BlenderPortable\\blender.exe',
            'D:\\BlenderPortable\\blender.exe',
            'C:\\Users\\55124152\\Downloads\\blender-4.2.1-windows-x64\\blender.exe',
            'C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe',
            'C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe'
        ];

    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            blenderCmd = `"${p}"`;
            usingWindowsBlender = p.toLowerCase().endsWith('.exe');
            break;
        }
    }

    if (!usingWindowsBlender) {
        console.warn('⚠️ Could not find a portable Blender.exe automatically. Falling back to "blender".');
    }
}

// Windows Blender cannot resolve absolute WSL paths like /home/...
// Relative paths work through WSL interop with cwd set to the project root.
const scriptArg = usingWindowsBlender
    ? path.relative(projectRoot, pythonScript)
    : `"${pythonScript}"`;

const outputArg = usingWindowsBlender
    ? path.relative(projectRoot, outputDir)
    : `"${outputDir}"`;

// --factory-startup prevents user add-ons (including Blender MCP Ultra)
// from auto-starting their WebSocket server on port 9876 during batch runs.
const command = `${blenderCmd} -b --factory-startup --python-exit-code 1 -P "${scriptArg}" -- "${outputArg}"`;

console.log(`Executing: ${command}\n`);

try {
    execSync(command, { stdio: 'inherit', cwd: projectRoot });

    const expectedFiles = ['tree.glb', 'library.glb'];
    const missing = expectedFiles.filter(
        (f) => !fs.existsSync(path.join(outputDir, f))
    );

    if (missing.length > 0) {
        throw new Error(`Missing expected output files: ${missing.join(', ')}`);
    }

    console.log('\n✅ Asset generation successful.');
} catch (error) {
    console.error('\n❌ Asset generation failed.');
    console.error(error.message);
    process.exit(1);
}