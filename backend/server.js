import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import mongoose from "mongoose"
import path from "path"
import authRoutes from "./routes/auth.routes.js"

dotenv.config({ path: path.resolve(import.meta.dirname, ".env") });

const app =express()
app.use(express.json())
app.use(cors())
app.use("/api/auth", authRoutes)

const PORT=process.env.PORT

const initializeDBandServer=async()=>{
    try{
        await mongoose.connect(process.env.MONGO_URL)
        app.listen(PORT,()=>{
            console.log(`server running ${PORT}`)
        })
    }catch(err){
        console.log("error in connecting db or starting server",err)
        process.exit(1)
    }
}

initializeDBandServer()

app.get("/health",(req,res)=>{
    return res.status(200).json({messge:"server is reached."})
})