import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

// Synthetic dimensions, deliberately independent of a print vendor's SKU.
export const spec = Object.freeze({ count:12, pageSize:[576,576], coverSize:[1164,576], edition:'garden-demo-v1' });
const ink = rgb(0.095,0.17,0.14), moss = rgb(0.10,0.34,0.26), black=rgb(0,0,0);
const yellow = rgb(1,0.76,0.19), mint = rgb(0.49,0.83,0.65), cream = rgb(1,0.975,0.89);
function label(page,font,value,cx,y,size,color=ink) {
  page.drawText(value, { x:cx-font.widthOfTextAtSize(value,size)/2, y,size,font,color });
}

// A printed sequence marker doubles as a counting exercise. Each page has
// exactly its page number in large petals, so order can be checked visually.
function flower(page,cx,cy,radius,n,color=false) {
  const petalRadius = Math.min(radius*.35, radius*Math.sin(Math.PI/Math.max(2,n))*.87);
  const middle = radius - petalRadius - 5;
  for (let i=0; i<n; i++) {
    const a=i*2*Math.PI/n + Math.PI/2;
    page.drawCircle({x:cx+radius*Math.cos(a),y:cy+radius*Math.sin(a),size:petalRadius,
      borderColor:color?ink:black,borderWidth:3,...(color ? {color:i%2?mint:yellow} : {})});
  }
  page.drawCircle({x:cx,y:cy,size:middle,borderColor:color?ink:black,borderWidth:3,...(color?{color:cream}:{})});
}

async function art(number, nickname) {
  const doc=await PDFDocument.create({updateMetadata:false});
  const bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const plain=await doc.embedFont(StandardFonts.Helvetica);
  if(number===0) {
    const page=doc.addPage(spec.coverSize);
    page.drawRectangle({x:0,y:0,width:1164,height:576,color:cream});
    page.drawRectangle({x:0,y:0,width:576,height:576,color:moss});
    page.drawRectangle({x:576,y:0,width:12,height:576,color:yellow});
    label(page,bold,'COUNT & COLOR',876,520,14,moss);
    label(page,bold,nickname+"'s Garden",876,453,46);
    flower(page,876,254,118,10,true);
    label(page,plain,'Twelve flowers to make your own',876,50,18);
    label(page,bold,'Which flower has five petals?',288,375,29,cream);
    label(page,plain,'Count the circles around each center.',288,323,19,cream);
    label(page,plain,'Pick your colors and fill the garden.',288,293,19,cream);
    label(page,bold,'SAMPLE   /   COVER PROOF',288,50,12,cream);
  } else {
    const page=doc.addPage(spec.pageSize);
    label(page,bold,nickname.toUpperCase()+"'S GARDEN",288,521,12,black);
    label(page,bold,'Color '+number+(number===1?' petal':' petals'),288,466,33,black);
    flower(page,288,264,126,number);
    label(page,plain,'Page '+String(number).padStart(2,'0')+' of 12',288,36,13,black);
  }
  return doc.save();
}

export async function sample(nickname='Sunny') {
  const pages=[];
  // Files 10, 11 and 12 arrive ahead of page 2.
  for(const number of [1,10,11,12,2,3,4,5,6,7,8,9]) pages.push({number, bytes:await art(number,nickname)});
  const cover=await art(0,nickname);
  return {store:'demo',order:'1001',line:'A',quantity:1,payment:'paid',files:{cover,pages},spec};
}
