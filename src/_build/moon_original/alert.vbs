
'simulate JavaScript alert() function
sub vbs_alert(prompt)
    MsgBox prompt, 48 , "Moon Phase II"
end sub

'simulate JavaScript confirm() function
function vbs_confirm(prompt)
    dim res
    res = MsgBox (prompt, 33, "Moon Phase II")
    if res=1 then
        confirm = true
    else
        confirm = false
    end if
end function
