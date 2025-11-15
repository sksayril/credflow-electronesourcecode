const { BUSY_SYNC } = require('@credflow/tesseract')


process.on("message", message => {
    (async ()=>{
        if(message.method == 'getFullSyncData'){
            const result = await BUSY_SYNC.getFullSyncData(message.data);
            process.send({result: result, type: 'DATA'});
        }
        else if(message.method == 'getNewSyncData'){
            const result = await BUSY_SYNC.getNewSyncData(message.data);
            process.send({result: result, type: 'DATA'});
        }

        process.exit();

    })();
});