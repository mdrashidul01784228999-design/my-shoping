import axios from 'axios';

// আগের /versual_shop রুট এখন নেই — নতুন Laravel API থেকে দোকান + পণ্য একসাথে আনা হয়
const API_URL = `${(process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8000').replace(/\/$/, '')}/api/shops`;

export async function getRawJsonData() {
  try {
    const { data } = await axios.get(API_URL, { params: { include: 'products' } });
    return data; // { shops: [ {id,name,...,products:[...]} ] }
  } catch (error) {
    console.error(axios.isAxiosError(error) ? `API Error: ${error.message}` : error);
    return null;
  }
}
