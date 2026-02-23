const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

async function test() {
    try {
        const loginRes = await axios.post('https://apinexo.miguelcuevas.com/api/auth/login', {
            email: 'admin@nexo.com',
            password: 'admin'
        });
        const token = loginRes.data.token;
        console.log('Got token');

        const form = new FormData();
        form.append('pdf', Buffer.from('test pdf content'), {
            filename: 'test.pdf',
            contentType: 'application/pdf'
        });

        console.log('Uploading PDF to POST /api/orders/1/pdf');
        const uploadRes = await axios.post('https://apinexo.miguelcuevas.com/api/orders/1/pdf', form, {
            headers: {
                ...form.getHeaders(),
                Authorization: `Bearer ${token}`
            }
        });
        console.log('Upload success:', uploadRes.data);
    } catch (error) {
        if (error.response) {
            console.error('Error status:', error.response.status);
            console.error('Error data:', error.response.data);
        } else {
            console.error('Error:', error.message);
        }
    }
}
test();
