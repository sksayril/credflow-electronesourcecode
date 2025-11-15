const log = require('electron-log');
const uuidv1 = require('uuid/v1');
const {Notification} = require('electron');

log.transports.console.format = '{h}:{i}:{s} {text}';

/**
 *
 * CODE START..
 *
 * ***/

let createNotification = (title,body,imagePath) => {

    let notificationObject = {
        title : title,
        body : body,
        silent : false,
        timeoutType : 'default'
    };

    if(imagePath)
        notificationObject.icon = imagePath;

    let notification = new Notification(notificationObject);

    notification.on('close',() => {
        notification.close();
    });

    notification.show();

};

let userNotifications = (type,notificationText) => {
    let notificationId = uuidv1();
    let text;
    let removalText = `<script>
                        ${  setTimeout(function(notificationId){
                            document.getElementById(notificationId).remove();
                             },3000,notificationId)
                         } //after 2 secs notification will disappear..
                    </script>`;

    switch(type)
    {
        case 'SUCCESS' : text = `<div class="row mt-2" id=${notificationId}>
                                   <div class="col-6">
                                    </div>
                                    <div class="col-6">
                                        <div class="alert fade alert-simple alert-success alert-dismissible text-left font__family-montserrat font__size-16 font__weight-light brk-library-rendered rendered show" role="alert" data-brk-library="component__alert"
                                        style="padding:2%;margin-bottom: 0;font-size: 0.85rem;">
                                                <strong class="font__weight-semibold">${type} </strong><br>${notificationText}
                                        </div>
                                    </div>
                                    ${removalText}
                                </div>`;
                        break;
        case 'ERROR' :  text = `<div class="row mt-2" id=${notificationId}>
                                   <div class="col-6">
                                    </div>
                                    <div class="col-6">
                                        <div class="alert fade alert-simple alert-danger alert-dismissible text-left font__family-montserrat font__size-16 font__weight-light brk-library-rendered rendered show" role="alert" data-brk-library="component__alert"
                                        style="padding:2%;margin-bottom: 0;font-size: 0.85rem;">
                                                <strong class="font__weight-semibold">${type} </strong><br>${notificationText}
                                        </div>
                                    </div>
                                    ${removalText}
                                </div>`;
                        break;
        case 'WARN' : text = `<div class="row mt-2" id=${notificationId}>
                                   <div class="col-6">
                                    </div>
                                    <div class="col-6">
                                        <div class="alert fade alert-simple alert-warning alert-dismissible text-left font__family-montserrat font__size-16 font__weight-light brk-library-rendered rendered show" role="alert" data-brk-library="component__alert"
                                        style="padding:2%;margin-bottom: 0;font-size: 0.85rem;">
                                                <strong class="font__weight-semibold">${type} </strong><br>${notificationText}
                                        </div>
                                    </div>
                                    ${removalText}
                                </div>`;
                        break;
        case 'INFO' :  text = `<div class="row mt-2" id=${notificationId}>
                                   <div class="col-6">
                                    </div>
                                    <div class="col-6">
                                        <div class="alert fade alert-simple alert-primary alert-dismissible text-left font__family-montserrat font__size-16 font__weight-light brk-library-rendered rendered show" role="alert" data-brk-library="component__alert"
                                        style="padding:2%;margin-bottom: 0;font-size: 0.85rem;">
                                                <strong class="font__weight-semibold">${type} </strong><br>${notificationText}
                                        </div>
                                    </div>
                                    ${removalText}
                                </div>`;
                        break;

        default :  text = "";
                    break;
    }

    return text;
};

module.exports = {createNotification , userNotifications};