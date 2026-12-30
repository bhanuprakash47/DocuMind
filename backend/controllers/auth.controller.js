import jwt from "jsonwebtoken"
import bcryptjs from "bcryptjs"

import { User } from "../models/User.js"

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

        const savedUser = await User.create({name,email,password:hashedPassword})

        return res.status(201).json({
            user:savedUser,
            success:true
        })
    }catch(err){
        res.status(500).json({error:err?.message||err?.data||err })
    }
}

const login=async(req,res)=>{
    const {email,password}=req.body
    try{
        if(!email || !password){
            return res.status(400).json({message:"required email and password."})
        }

        const user= await User.findOne({email}).select("+password")
        if(!user){
            return res.status(404).json({message:"User not found."})
        }
        
        const isPasswordCorrect= await bcryptjs.compare(password,user.password)
        if(!isPasswordCorrect){
            return res.status(401).json({message:"Invalid Credentials"})
        }

        const token= jwt.sign({ id: user._id },process.env.JWT_SECRET,{expiresIn:"1d"})

        return res.status(200).json({success:true,token})

    }catch(err){
        res.status(500).json({error:err?.message||err?.data||err})
    }
}

export { register, login }