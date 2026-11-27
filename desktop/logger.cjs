const fs = require('node:fs');
const path = require('node:path');
const { format } = require('node:util');

// Лог пишется в userData/logs/main.log; при превышении размера старый уходит в main.old.log
const MAX_SIZE = 2 * 1024 * 1024;

let logFile = null;
let oldLogFile = null;
const pending = []; // строки, записанные до init()

function init(dir) {
    fs.mkdirSync(dir, { recursive: true });
    logFile = path.join(dir, 'main.log');
    oldLogFile = path.join(dir, 'main.old.log');

    try {
        if (fs.statSync(logFile).size > MAX_SIZE) {
            fs.renameSync(logFile, oldLogFile);
        }
    } catch {
        // файла ещё нет
    }

    for (const line of pending.splice(0)) {
        write(line);
    }
}

function write(line) {
    try {
        fs.appendFileSync(logFile, line);
    } catch {
        // лог не должен ронять приложение
    }
}

function log(...args) {
    const line = `${new Date().toISOString()} ${format(...args)}\n`;
    process.stdout.write(line);

    if (logFile) {
        write(line);
    } else {
        pending.push(line);
    }
}

// Содержимое логов целиком (сначала старый, потом текущий)
function readAll() {
    return [oldLogFile, logFile]
        .map((file) => {
            try {
                return fs.readFileSync(file, 'utf8');
            } catch {
                return '';
            }
        })
        .join('');
}

module.exports = { init, log, readAll };
