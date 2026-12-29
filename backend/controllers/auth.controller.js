import jwt from "jsonwebtoken"
import bcryptjs from "bcryptjs"

import User from "../models/User"

const register=async(req,res)=>{
    const {name,email,password}=req.body
    try{
        if(!name || !email || !password){
            return res.status(400).json({message:"required all fields"})
        }
        

        const user= await User.findOne({email})
        if(user){
            return res.status(409).json({message:"user already exists."})
        }

        const hashedPassword= await bcryptjs.hash(password,Number(process.env.SALT_ROUNDS)||12)

        const savedUser = await User.create({name,email,hashedPassword})

        return res.status(201).json({
            user:savedUser,
            success:true
        })
    }catch(err){
        res.status(500).json({error:err?.message||err?.data||err })
    }
}

const login=async(req,res)=>{}

export { register, login }