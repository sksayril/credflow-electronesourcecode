document.addEventListener("DOMContentLoaded", async function(event) {
  const { ipcRenderer } = require("electron");
  const fs = require("fs");
  const log = require('electron-log');
  const sentry = require('@sentry/electron');
  sentry.init({dsn : process.env.SENTRY_DSN});

    log.transports.console.format = '{h}:{i}:{s} {text}';

    /***
     *
     *  CODE START..
     *
     * ***/

    const logout = async () => {
        ipcRenderer.send("getAppPath", "");
        ipcRenderer.on("getAppPath", (event, args) => {

            if(navigator.onLine)
            {
                //read the token first..

                const authorization = fs.readFileSync(args + "\\app_files\\login.txt","utf-8");
                const token = authorization.split(":")[0];

                fs.unlink(args + "\\app_files\\login.txt",(err) => {
                    if(err)
                    {
                        log.error("unable to unlink file on logout.. = "+ err.message);
                        //notify the user..
                    }
                    else
                    {
                        //clear the sync object..
                        ipcRenderer.send("logout",{token});
                        window.location.href = "./login.html";
                    }
                });
            }
            else
            {

            }
        });
    };


  window.logout = logout;
});
