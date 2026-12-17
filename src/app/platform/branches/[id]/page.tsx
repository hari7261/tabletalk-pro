import {redirect} from "next/navigation";
export default function Page({params}:{params:{id:string}}){redirect("/platform/restaurants/"+encodeURIComponent(params.id))}
