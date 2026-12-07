"use client";

import { useState } from "react";

type Faq = { question: string; answer: string };

export function BusinessContentFields({ services = [], gallery = [], faqs = [], serviceLimit = 3, galleryLimit = 3 }: { services?: string[]; gallery?: string[]; faqs?: Faq[]; serviceLimit?: number; galleryLimit?: number }) {
  const [serviceRows, setServiceRows] = useState(services.length ? services : [""]);
  const [galleryRows, setGalleryRows] = useState(gallery.length ? gallery : [""]);
  const [faqRows, setFaqRows] = useState<Faq[]>(faqs.length ? faqs : [{ question: "", answer: "" }]);

  return <>
    <fieldset className="field editable-list"><legend>Services</legend><small>Add the services customers can contact you about.</small>
      {serviceRows.map((service, index) => <div className="editable-row" key={index}><label className="sr-only" htmlFor={`service_${index}`}>Service {index + 1}</label><input id={`service_${index}`} name="services" value={service} maxLength={100} placeholder="For example, Home cleaning" onChange={(event) => setServiceRows(serviceRows.map((row, i) => i === index ? event.target.value : row))} /><button className="btn secondary small remove-row" type="button" onClick={() => setServiceRows(serviceRows.filter((_, i) => i !== index))} aria-label={`Remove service ${index + 1}`}>Remove</button></div>)}
      {serviceRows.length < serviceLimit && <button className="btn secondary small" type="button" onClick={() => setServiceRows([...serviceRows, ""])}>Add a service</button>}
      <small>Free listings can include up to {serviceLimit} services.</small>
    </fieldset>
    <fieldset className="field editable-list"><legend>Photos</legend><small>Choose image files from your device. You can add up to {galleryLimit} photos.</small>
      {galleryRows.filter(Boolean).map((image, index) => <div className="editable-row" key={index}><span className="photo-name">{image.split("/").pop()}</span><input type="hidden" name="gallery" value={image} /><button className="btn secondary small remove-row" type="button" onClick={() => setGalleryRows(galleryRows.filter((_, i) => i !== index))} aria-label={`Remove photo ${index + 1}`}>Remove</button></div>)}
      <label className="upload-label" htmlFor="galleryFiles">Upload photos</label><input id="galleryFiles" name="galleryFiles" type="file" accept="image/jpeg,image/png,image/webp" multiple />
      <small>JPG, PNG or WebP, up to 2 MB per image. Uploaded photos are saved with your page.</small>
    </fieldset>
    <fieldset className="field editable-list"><legend>Frequently asked questions</legend><small>Add common questions customers ask. Leave a pair blank or remove it if you do not need it.</small>
      {faqRows.map((faq, index) => <div className="faq-row editable-faq" key={index}><div className="field"><label htmlFor={`faqQuestion_${index}`}>Question {index + 1}</label><input id={`faqQuestion_${index}`} name={`faqQuestion_${index}`} value={faq.question} maxLength={180} placeholder="For example, Which areas do you serve?" onChange={(event) => setFaqRows(faqRows.map((row, i) => i === index ? { ...row, question: event.target.value } : row))} /></div><div className="field"><label htmlFor={`faqAnswer_${index}`}>Answer</label><input id={`faqAnswer_${index}`} name={`faqAnswer_${index}`} value={faq.answer} maxLength={800} placeholder="Write a short, helpful answer" onChange={(event) => setFaqRows(faqRows.map((row, i) => i === index ? { ...row, answer: event.target.value } : row))} /></div><button className="btn secondary small remove-row" type="button" onClick={() => setFaqRows(faqRows.filter((_, i) => i !== index))}>Remove</button></div>)}
      {faqRows.length < 10 && <button className="btn secondary small" type="button" onClick={() => setFaqRows([...faqRows, { question: "", answer: "" }])}>Add a question</button>}
    </fieldset>
  </>;
}
