const AWS = require('aws-sdk');
AWS.config.region = 'ap-south-1';
const s3 = new AWS.S3({
	accessKeyId: process.env.AWS_ID,
	secretAccessKey: process.env.AWS_SECRET
});

const uploadS3 = (file,key) => {
return new Promise((resolve,reject) => {
        
        const data = {
            Bucket: 'tallysyncbucket',
			Key: key,
			Body: file,
			ContentType: 'zip',
			ContentDisposition: 'attachment'
        }

        let p1 = s3.upload(data).promise();

        Promise.all([p1]).then(value => {
			resolve(value[0].Key);
		}).catch(e => reject(e));

    });
};






module.exports = {
 uploadS3   
}