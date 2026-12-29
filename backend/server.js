import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import mongoose from "mongoose"

dotenv.config({ path: "../.env" });

const app =express()
app.use(express.json())
app.use(cors())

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