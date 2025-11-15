document.addEventListener("DOMContentLoaded", event => {
    const fs = require("fs");
    const { ipcRenderer } = require("electron");
    ipcRenderer.send("getAppPath", "");
    let path = "";
    ipcRenderer.on("getAppPath", (event, args) => {
        path = args;
        loadUser();
    });
    function loadUser() {
        ipcRenderer.send("currentUser");
        ipcRenderer.on("currentUser", (e, values) => {
            const { error, data } = values;
            if (error) {
                //Nothing to show
            } else {
                const { name, email, phone } = data;
                $("#fullname").text(name);
                $("#full-name").text(name);
                $("#email").text(email);
                $("#email-data").text(email);
                $("#phone").text(phone);
                $("#phone-data").text(phone);
            }
        });
    }
    loadUser();

    const logout = async () => {
        ipcRenderer.send("getAppPath", "");
        ipcRenderer.on("getAppPath", (event, args) => {

            if(navigator.onLine)
            {
                //read the token first..

                const authorization = fs.readFileSync(args + "\\app_files\\login.txt","utf-8");
                const token = authorization.split(":")[0];

                fs.unlink(args + "\\app_files\\login.txt",(err) => {
                    if (err) {
                        ipcRenderer.send("sendLogs", {
                            message: `Unable to unlink file on logout.. = ${err.message}`
                        });
                        //notify the user..
                    } else {
                        //clear the sync object..
                        ipcRenderer.send("logout", { token });
                        window.location.href = "./login.html";
                    }
                });
            }
        });
    };

    $("#logout").click(logout);
});
