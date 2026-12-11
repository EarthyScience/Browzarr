import React, { useEffect } from 'react'
import '../layout/css/Error.css'
import { useErrorStore } from '@/stores/ErrorStore'
import { errorList } from './errorList'
import { useShallow } from 'zustand/shallow'
import { Button } from '@/components/ui'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { FaGithub } from 'react-icons/fa6'
export const Error = () => {
    const {error, customError, setError, setCustomError} = useErrorStore(useShallow(s => s))
  return (
    <>
    {error && <Dialog open={true} onOpenChange={e=>setError(null)}>
        <DialogContent aria-describedby='Error Message' >
            <DialogTitle className="text-center text-lg font-semibold">
                Error: {errorList[error as keyof typeof errorList].title}
            </DialogTitle>
            <div className='error-message'>
                {errorList[error as keyof typeof errorList].description}
                {customError &&
                <div className='bg-red-50 p-2 mt-2 rounded-md border-solid border-1'>
                    {customError}
                </div>
                }
            </div>
            <div className='flex justify-center gap-2 mt-[10px]'>
                {error === 'plotCrash' && <Button
                    variant='link'
                    className='cursor-pointer hover:scale-[1.1]'
                    onClick={() => window.open(`https://github.com/EarthyScience/Browzarr/issues/new?${new URLSearchParams({
                        title: 'Plot crashed',
                        body: `**Error description**\n\`\`\`\n${customError}\n\`\`\`\n\n**Steps to reproduce**\n`
                    })}`, '_blank', 'noopener,noreferrer')}
                >
                <FaGithub />
                Report bug
                </Button>}
                <Button
                variant='pink'
                    className='cursor-pointer hover:scale-[1.1]'
                    onClick={e=>{setError(null); setCustomError(null)}}
                >
                Okay
                </Button>
            </div>
      </DialogContent>
    </Dialog>}
    </>
  )
}
