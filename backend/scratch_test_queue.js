const fetch = require('node-fetch');

async function test() {
    const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImVtYWlsIjoiYWRtaW5AdGVjaC5jb20iLCJyb2xlSWQiOjIsImlhdCI6MTc3NjY5NDg4MSwiZXhwIjoxNzczMjk5NjgxfQ.R6hJOIenHAfOykv7eYUwakCoWtqdWu2ksXqVpIaj2Ng';
    try {
        const res = await fetch('http://localhost:5000/support/staff/queue', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        console.log('Status:', res.status);
        const data = await res.json();
        console.log('Data:', JSON.stringify(data, null, 2));
    } catch (e) {
        console.error('Error:', e.message);
    }
}

test();
