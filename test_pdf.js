const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

async function uploadPdf() {
    try {
        console.log('Logging in...');
        const loginRes = await axios.post('https://apinexo.miguelcuevas.com/api/auth/login', {
            email: 'admin@nexo.com',
            password: 'admin'
        });
        const token = loginRes.data.token;
        console.log('Logged in successfully, token received.');

        const form = new FormData();
        form.append('pdf', Buffer.from('%PDF-1.4 test'), {
            filename: 'test.pdf',
            contentType: 'application/pdf'
        });

        console.log('Sending PDF POST to /api/orders/1/pdf...');
        const uploadRes = await axios.post('https://apinexo.miguelcuevas.com/api/orders/1/pdf', form, {
            headers: {
                ...form.getHeaders(),
                Authorization: `Bearer ${token}`
            }
        });

        console.log('Success:', uploadRes.data);
    } catch (error) {
        if (error.response) {
            console.error('Error status:', error.response.status);
            console.error('Error body:', error.response.data);
        } else {
            console.error('Error:', error.message);
        }
    }
}
uploadPdf();
