document.addEventListener("DOMContentLoaded", async function() {
    const { ipcRenderer,shell } = require("electron");
    const fs = require("fs");
    const log = require('electron-log');
    const {userNotifications} = require('../utilities/notification');
    const sentry = require('@sentry/electron');
    sentry.init({dsn : process.env.SENTRY_DSN});

    log.transports.console.format = '{h}:{i}:{s} {text}';

    ipcRenderer.send("getAppPath", "");
    let path = "";

    const retryFunction = () => {
        if(navigator.onLine)
        {
            const authorization = fs.readFileSync(path + "\\app_files\\login.txt", "utf8");
            const accessToken = authorization.split(":")[0];
            if (accessToken)
            {
                ipcRenderer.send('listAllCompanies')
                ipcRenderer.on('listAllCompanies',(event,values)=>{
                    const {error, response} = values;
                    if(error) {
                        setTimeout(retryFunction,20000);
                    }else {
                        const {data} =  response;
                        if (data.length > 0) {
                            log.info("Already logged in with Companies");
                            ipcRenderer.send("start_subsequent_sync","");
                            if(process.env.isAutoImportVouchers === "true")
                            {
                                ipcRenderer.send("start_voucher_sync",{
                                    token : accessToken
                                });
                            }
                            window.location.href = "./myCompanies.html";
                        } else {
                            log.info("Already logged in with no company");
                            window.location.href = "./addCompany.html";
                        }
                    }
                });
              
            }
        }
        else
        {
            setTimeout(retryFunction,20000);
        }
    };

    ipcRenderer.on("getAppPath", (event, args) => {
        try {
            path = args;
            const authorization = fs.readFileSync(path + "\\app_files\\login.txt", "utf8");
            const accessToken = authorization.split(":")[0];

            if (accessToken)
            {
                ipcRenderer.send('listAllCompanies')
                ipcRenderer.on('listAllCompanies',(event,values)=>{
                    const {error, response} = values;
                    if (error){
                        if(error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT' || error.code === 'ENETUNREACH' || error.code === 'ECONNRESET' || error.code === 'ENOTFOUND' || error.message === 'Network Error')
                        $('#notification-container').append(userNotifications('ERROR','Cannot Contact CredFlow Server'));
                    else
                        $('#notification-container').append(userNotifications('ERROR',error.message));

                    //retry here..
                    setTimeout(retryFunction,20000);

                    log.error("Error in fetching organization or cannot login = "+error.message);
                    }else{         
                        const {data} = response;                 
                        if (data.length > 0) {
                            log.info("Already logged in with Companies");
                            ipcRenderer.send("start_subsequent_sync","");
                            if(process.env.isAutoImportVouchers === "true")
                            {
                                ipcRenderer.send("start_voucher_sync",{
                                    token : accessToken
                                });
                            }
                            window.location.href = "./myCompanies.html";
                        } else {
                            log.info("Already logged in with no company");
                            window.location.href = "./addCompany.html";
                        }
                    }
            });
        }
            
        }catch(ex)
        {
            log.error("Exception in login page = "+ex.message);
        }
    });

    async function sendLoginRequest(e)
    {
        try {
            e.preventDefault();

            const username = $("#abcdef").val();
            const password = $("#exampleInputPassword1").val();

            //validate username and password

            if(!password)
            {
                $('#notification-container').append(userNotifications('WARN','Password is Empty !'));
                return;
            }

            //loading modal on..

            $('#loading-container').css('display','block');

            //first check if he is having token in app files and validate that token (by pass if valid)



            fs.readFile(path + "\\app_files\\login.txt", "utf8",(err,data) => {
                if(err)
                {
                    log.error("Error in reading token from file = "+err.message)
                    ipcRenderer.send('loginRequest', {
                        userName: username,
                        password: password,
                        appVersion: process.env.APP_VERSION
                    });
                    ipcRenderer.on('loginRequest', (event, values)=>{
                        const {error, response} = values;
                        console.log(error, response)
                        if (error) {
                            //cannot log in , show that to user
                            $('#loading-container').css('display', 'none');
                            if (
                                error.code === 'ECONNREFUSED' ||
                                error.code === 'ETIMEDOUT' ||
                                error.code === 'ENETUNREACH' ||
                                error.code === 'ECONNRESET' ||
                                error.code === 'ENOTFOUND' ||
                                error.message === 'Network Error'
                            )
                                $('#notification-container').append(
                                    userNotifications('ERROR', 'Cannot Contact CredFlow Server')
                                );
                            else if (error.response && error.response.status == 401)
                                $('#notification-container').append(userNotifications('ERROR', error.response.data));
                            else
                                $('#notification-container').append(
                                    userNotifications(
                                        'ERROR',
                                        error.message || 'Unable to login. Please check your internet'
                                    )
                                );
                        } else {
                            const { authorization } = response.headers;
                            const token = authorization.split(':')[0];

                            const { data } = response;

                            if (authorization) {
                                const { haveCompany } = data;
                                if (!fs.existsSync(path + '\\app_files')) fs.mkdirSync(path + '\\app_files');
                                fs.writeFile(path + '\\app_files\\login.txt', authorization, function (err) {
                                    if (err) {
                                        log.error('cannot write in file = ' + err.message);
                                        $('#notification-container').append(
                                            userNotifications('ERROR', 'This App does not have Writing Permissions')
                                        );
                                        $('#loading-container').css('display', 'none');
                                        return;
                                    }
    
                                    log.info("token is saved in file");
                                    if (!process.env.accountingSoftware){
                                        window.location.href = "./chooseAccounting.html";
                                    } else if (!process.env.accountingSoftwareDB) {
                                        window.location.href = "./chooseAccountingDB.html";
                                    } else if (haveCompany) {
                                        window.location.href = "./myCompanies.html";
                                        ipcRenderer.send("start_subsequent_sync","");
                                        if(process.env.isAutoImportVouchers === "true")
                                        {
                                            ipcRenderer.send("start_voucher_sync",{
                                                token : token
                                            });
                                        }
                                    } else {
                                        window.location.href = './addCompany.html';
                                    }
                                });
                            }
                        }
                    })
                }
                else
                {
                    if(data)
                    {
                        const accessToken = data.split(":")[0];
                        ipcRenderer.send('listAllCompanies')
                        ipcRenderer.on('listAllCompanies',(event,values)=>{
                            const {error, response} = values;
                            if (error){
                                log.info("Error in by passing login screen = "+error.message);
                                ipcRenderer.send('loginRequest', {
                                    userName: username,
                                    password: password,
                                    appVersion: process.env.APP_VERSION
                                });
                                ipcRenderer.on('loginRequest', (event, values)=>{
                                    const {error, response} = values;
                                    if (error) {
                                        //cannot log in , show that to user

                                        $('#loading-container').css('display', 'none');
                                        if (
                                            error.code === 'ECONNREFUSED' ||
                                            error.code === 'ETIMEDOUT' ||
                                            error.code === 'ENETUNREACH' ||
                                            error.code === 'ECONNRESET' ||
                                            error.code === 'ENOTFOUND' ||
                                            error.message === 'Network Error'
                                        )
                                            $('#notification-container').append(
                                                userNotifications('ERROR', 'Cannot Contact CredFlow Server')
                                            );
                                        else if (error.response && error.response.status == 401)
                                            $('#notification-container').append(
                                                userNotifications('ERROR', error.response.data)
                                            );
                                        else
                                            $('#notification-container').append(
                                                userNotifications(
                                                    'ERROR',
                                                    error.message || 'Unable to login. Please check your internet'
                                                )
                                            );
                                    } else {
                                        const { authorization } = response.headers;
                                        const token = authorization.split(':')[0];

                                        const { data } = response;
                                        if (token) {
                                            const { haveCompany } = data;
                                            if (!fs.existsSync(path + '\\app_files'))
                                                fs.mkdirSync(path + '\\app_files');
                                            fs.writeFile(
                                                path + '\\app_files\\login.txt',
                                                authorization,
                                                function (err) {
                                                    if (err) {
                                                        log.error('cannot write in file = ' + err.message);
                                                        $('#notification-container').append(
                                                            userNotifications(
                                                                'ERROR',
                                                                'This App does not have Writing Permissions'
                                                            )
                                                        );
                                                        $('#loading-container').css('display', 'none');
                                                        return;
                                                    }

                                                    log.info('token is saved in file');

                                                    if (haveCompany) {
                                                        if (process.env.isAutoImportVouchers === 'true') {
                                                            ipcRenderer.send('start_voucher_sync', {
                                                                token: token
                                                            });
                                                        }
                                                        window.location.href = './myCompanies.html';
                                                        ipcRenderer.send('start_subsequent_sync', '');
                                                    } else {
                                                        window.location.href = './addCompany.html';
                                                    }
                                                }
                                            );
                                        }
                                    }
                                });
                            
                            }
                            else{
                                const { data = [] } = response;
                                if (data.length > 0) {
                                    log.info("Already logged in with Companies");
                                    ipcRenderer.send("start_subsequent_sync","");
                                    if(process.env.isAutoImportVouchers === "true")
                                    {
                                        ipcRenderer.send("start_voucher_sync",{
                                            token : accessToken
                                        });
                                    }
                                    window.location.href = "./myCompanies.html";
                                } else {
                                    log.info("Already logged in with no company");
                                    window.location.href = "./addCompany.html";
                                }
                            }
                        });
                       
                    }
                    else
                    {
                        ipcRenderer.send('loginRequest', {
                            userName: username,
                            password: password,
                            appVersion: process.env.APP_VERSION
                        });
                        ipcRenderer.on('loginRequest',(event,values)=>{
                            const {error, response} = values;
                            if (error) {
                                //cannot log in , show that to user
                                $('#loading-container').css('display', 'none');
                                if (
                                    error.code === 'ECONNREFUSED' ||
                                    error.code === 'ETIMEDOUT' ||
                                    error.code === 'ENETUNREACH' ||
                                    error.code === 'ECONNRESET' ||
                                    error.code === 'ENOTFOUND' ||
                                    error.message === 'Network Error'
                                )
                                    $('#notification-container').append(
                                        userNotifications('ERROR', 'Cannot Contact CredFlow Server')
                                    );
                                else if (error.response && error.response.status == 401)
                                    $('#notification-container').append(
                                        userNotifications('ERROR', error.response.data)
                                    );
                                else
                                    $('#notification-container').append(
                                        userNotifications(
                                            'ERROR',
                                            error.message || 'Unable to login. Please check your internet'
                                        )
                                    );

                                log.error('cannot log in = ' + error.message);
                            } else {
                                const { authorization } = response.headers;
                                const token = authorization.split(':')[0];

                                const { data } = response;

                                if (token) {
                                    const { haveCompany } = data;
                                    if (!fs.existsSync(path + '\\app_files')) fs.mkdirSync(path + '\\app_files');
                                    fs.writeFile(path + '\\app_files\\login.txt', authorization, function (err) {
                                        if (err) {
                                            log.error('cannot write in file = ' + err.message);
                                            $('#notification-container').append(
                                                userNotifications('ERROR', 'This App does not have Writing Permissions')
                                            );
                                            $('#loading-container').css('display', 'none');
                                            return;
                                        }

                                        log.info('token is saved in file');

                                        if (haveCompany) {
                                            if (process.env.isAutoImportVouchers === 'true') {
                                                ipcRenderer.send('start_voucher_sync', {
                                                    token: token
                                                });
                                            }
                                            window.location.href = './myCompanies.html';
                                            ipcRenderer.send('start_subsequent_sync', '');
                                        } else {
                                            window.location.href = './addCompany.html';
                                        }
                                    });
                                }
                            }
                                
                                    
                        });
                    }
                }
            });
        }
        catch(ex)
        {
            console.log(ex);
            log.error("Exception in logging function = "+ex.message);
        }

    }

    $("#login-button").click(sendLoginRequest);

    const authenticateUser = (event) => {
        event.preventDefault();

        ipcRenderer.send('logoutRequest')
        ipcRenderer.on('logoutRequest',(event,values)=>{
            const {error} = values;
            if (error){
                let authAlert = document.getElementById('authAlert');
                authAlert.style.display = 'block';
                authAlert.innerText = `${error.response ? error.response.data : error.message}`;
            }else {
                let authSucAlert = document.getElementById('authSucAlert');
                authSucAlert.style.display = 'block';
                authSucAlert.innerText = `SUCCESS`;
            }
           
        });

    };

    const openAuthPopUp = () => {
        $('#authModal').modal({
            backdrop  :"static",
            keyboard : false,
            show : true,
        })
    };

    const closeAuthPopUp = () => {
        document.getElementById('authAlert').style.display = 'none';
        document.getElementById('authSucAlert').style.display = 'none';
        $('#authModal').modal('hide');
    };

    const openSignUpUrl = () => {
        shell.openExternal('https://app.credflow.in','_blank');
    };

    document.getElementById('auth-form').addEventListener('submit',authenticateUser,true);

    window.openAuthPopUp = openAuthPopUp;
    window.closeAuthPopUp = closeAuthPopUp;
    window.openSignUpUrl = openSignUpUrl;

});
