import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { growthReturn } from './growthPresentation';

export default function GrowthBackLink(){
 const [params]=useSearchParams(),to=growthReturn(params.get('growthReturn'));
 return to?<Link className="sa-growth-inline-action" to={to}><ArrowLeft size={14}/>Back to Growth Intelligence</Link>:null;
}
