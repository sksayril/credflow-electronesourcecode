window.addEventListener("DOMContentLoaded", () => {

    const { shell } = require('electron');

    function openBrowserUrl(url){
        url && shell.openExternal(url)
    }



    ipcRenderer.on("updateEnv", (event, args) => {
        for(let key in args){
            process.env[key] = args[key];
        }

        if(process.env.accountingSoftware == "tally"){
            $('#accounting-software-logo').html("<img src=\"..\\assets\\tally_logo.png\" alt=\"tally_logo\" />")
            $('.busy').css({'display':'none'})
        } else {
            $('#accounting-software-logo').html("<img src=\"..\\assets\\image 3.png\" alt=\"busy_logo\" />")
        }

        if(process.env.BUSY_APP_LATEST_DOWNLOAD_URL && process.env.BUSY_APP_LATEST_DOWNLOAD_URL != "undefined" && process.env.IS_FORCE_UPDATE && process.env.IS_FORCE_UPDATE != "false"){

            $('#updateDownloadBtn').html(`<a onclick="openBrowserUrl('${process.env.BUSY_APP_LATEST_DOWNLOAD_URL}')" type="button" style="margin-top:20px" class="btn btn-primary">Download the App</a><br/>
            <div style="margin-top:10px"><a href="${process.env.BUSY_APP_LATEST_DOWNLOAD_URL}" style="margin-top:10px">${process.env.BUSY_APP_LATEST_DOWNLOAD_URL}</a></div>`)
            $('#updateModal').modal({
                backdrop: 'static',
                show: true,
                keyboard: false
            })
        }
    });




    ipcRenderer.on("accountingSoftwareConnectionStatus", (event, args) => {
        process.env.con = args.isConnected;
        if (args.isConnected) {
          $("#accounting-software-status").text("Connected").css("color", "green");
        } else {
            $("#accounting-software-status").text(`Service Not Runing `).css("color", "red");
        }
    });

    ipcRenderer.on("app_version",(event,args) => {
        let y = document.getElementById('copyright-text');
        $('#version-no').html(`v ${args.version} #${args.buildVersion}`);
        y.innerHTML = `&#9400; ${new Date().getFullYear()} CredFlow`;
    });


    ipcRenderer.on('currentUser', (e,values)=>{
        const {error, data} = values;
        if(error){
            //No action
        }else{
            const {name, email, phone} = data;
            $("#fullname").text(name);
            $("#email").text(email);
            $("#phone").text(phone);
        }
    });

    const logout = async () => {
        ipcRenderer.send("getAppPath", "");
        ipcRenderer.on("getAppPath", (event, args) => {
            if (navigator.onLine) {
                //read the token first..
                try {
                    const authorization = fs.readFileSync(args + "\\app_files\\login.txt","utf-8");
                    const token = authorization.split(":")[0];
                    ipcRenderer.send("logout", { token });
                } catch (ex) {
                    $("#notification-container").append(
                        userNotifications("ERROR", "Unable to logout")
                    );
                    log.error("Error in reading token = " + ex.message);
                }
            }
            else {
                $("#notification-container").append(
                    userNotifications("ERROR", "Internet is disconnected")
                );
            }
        });
    };


    ipcRenderer.send("updateEnv");
    ipcRenderer.send("app_version","");
    ipcRenderer.send('currentUser');
    ipcRenderer.send("accountingSoftwareConnectionStatus", "");

    $("#logout").on('click',logout);
    

    const onlineStatus = $("#internet-status");
    $(onlineStatus).html(
        navigator.onLine === true ? "Connected" : "Disconnected"
    );
    $(onlineStatus).css("color", navigator.onLine === true ? "green" : "red");
    setInterval(() => {
        $(onlineStatus).html(
            navigator.onLine === true ? "Connected" : "Disconnected"
        );
        $(onlineStatus).css("color", navigator.onLine === true ? "green" : "red");
    }, 10000);

    window.openBrowserUrl = openBrowserUrl;
});