const { app, webContents } = require('electron');
const fs = require('fs');
const log = require('electron-log');
const crypto = require('crypto');
const algorithm = 'aes-256-cbc';
const cryptoIV = "493447a9ebb6b2dfb17864fffcfb4cb2";

const getAccessToken = () => {
    return new Promise((resolve) => {
        fs.readFile(process.env.BASE_PATH + '\\app_files\\login.txt', 'utf8', function (err, data) {
            if (err) {
                log.error(`Error while reading login file: ${err.message}`);
                resolve('');
            }
            const accessToken = data.split(':')[0];
            resolve(accessToken);
        });
    });
};

const getUserPath = () => {
    const path = app.getPath('userData');
    return path;
};

const fetchMainWindow = () => {
    let localWindow = webContents.getAllWebContents()[0];
    return localWindow;
};



const getDecryptedPassword = (username, password) => {
    if(!(username && password)) return "";

    try{
        const encryptedText = Buffer.from(password, 'hex');
        const decipher = crypto.createDecipheriv(algorithm, createKey(username), Buffer.from(cryptoIV, 'hex'));
        let decrypted = decipher.update(encryptedText);
        decrypted = Buffer.concat([decrypted, decipher.final()]);

        return decrypted.toString();
    }catch(e){
        log.error(e)
        return password;
    }
}

const getEncryptedPassword = (username, password) => {
    if(!(username && password)) return "";

    try{
        const cipher = crypto.createCipheriv(algorithm, createKey(username), Buffer.from(cryptoIV, 'hex'));
        let encrypted = cipher.update(password);
        encrypted = Buffer.concat([encrypted, cipher.final()]);
        return encrypted.toString('hex');
    }catch(e){
        log.error(e)
        return password;
    }
}

const createKey = (username) =>{
    const hash = crypto.createHmac('sha256', username).digest('hex');
    return hash.substring(0, 32);
}


module.exports = { getAccessToken, fetchMainWindow, getUserPath, getDecryptedPassword, getEncryptedPassword};
