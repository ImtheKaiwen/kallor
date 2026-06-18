#Requires AutoHotkey v2.0

; XButton1: Farenin yan tuşu (Genelde "Geri" tuşu)
XButton1::
{
    ; Alt tuşunu basılı tut
    Send "{Alt down}"
    ; Tab tuşuna bir kez bas
    Send "{Tab}"
    
    ; Yan tuş bırakılana kadar bekle
    KeyWait "XButton1"
    
    ; Alt tuşunu serbest bırak (Böylece menü kapanır ve seçilen pencere gelir)
    Send "{Alt up}"
}