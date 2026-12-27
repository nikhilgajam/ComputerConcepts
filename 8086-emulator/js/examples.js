/* ============================================================================
   Intel 8086 Example Programs Library
   Every program assembles cleanly and demonstrates real 8086 features.
   ============================================================================ */
(function (global) {
  "use strict";

  global.EXAMPLES_8086 = [
    {
      id: "hello",
      title: "1. Hello World (INT 21h)",
      tab: "terminal",
      code: `; ===================================================
; Classic 8086 Hello World using DOS INT 21h (AH=09h)
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET msg      ; Point DX to '$'-terminated string
    MOV AH, 09h             ; DOS print string service
    INT 21h

    MOV AH, 4Ch             ; Exit program cleanly
    MOV AL, 00h
    INT 21h

msg DB 'Hello from Intel 8086 Studio!', 0Dh, 0Ah
    DB 'Full 16-bit CPU, 1MB RAM, VGA & I/O Ports ready.', 0Dh, 0Ah, '$'
`
    },
    {
      id: "vga_banner",
      title: "2. VGA Color Banner (B800:0000)",
      tab: "terminal",
      code: `; ===================================================
; Direct Video Memory Writes to CGA/VGA B800:0000
; Each character cell = 2 bytes: [ASCII][Attribute]
; ===================================================
ORG 100h

start:
    MOV AX, 0B800h
    MOV ES, AX              ; ES points to video RAM
    MOV SI, OFFSET banner   ; Source string
    MOV DI, 160 * 4 + 20    ; Row 4, Column 10
    MOV BL, 0Bh             ; Starting color attribute (Light Cyan)

draw_loop:
    MOV AL, [SI]            ; Load ASCII character
    CMP AL, 0
    JE  done
    MOV ES:[DI], AL         ; Write char byte
    MOV ES:[DI+1], BL       ; Write color attribute
    INC SI
    ADD DI, 2
    INC BL                  ; Cycle rainbow foreground color
    AND BL, 0Fh
    CMP BL, 0
    JNE draw_loop
    MOV BL, 0Ah
    JMP draw_loop

done:
    ; Set cursor below the banner
    MOV AH, 02h
    MOV DH, 7
    MOV DL, 0
    INT 10h
    HLT

banner DB '=== INTEL 8086 DIRECT VIDEO MEMORY ===', 0
`
    },
    {
      id: "factorial",
      title: "3. Factorial via Recursion (CALL/PUSH/POP)",
      tab: "terminal",
      code: `; ===================================================
; Computes 7! = 5040 recursively using stack frames
; Result stored in AX (0x13B0 = 5040) & printed
; ===================================================
ORG 100h

start:
    MOV CX, 7               ; Compute 7!
    CALL factorial          ; Result returned in AX
    PUSH AX                 ; Save result

    MOV DX, OFFSET label_msg
    MOV AH, 09h
    INT 21h

    POP AX
    CALL print_dec          ; Print AX as decimal

    MOV AH, 4Ch
    INT 21h

; Recursive factorial: input CX, output AX
factorial:
    CMP CX, 1
    JBE base_case
    PUSH CX
    DEC CX
    CALL factorial
    POP CX
    MUL CX                  ; DX:AX = AX * CX
    RET
base_case:
    MOV AX, 1
    RET

; Print unsigned 16-bit integer in AX
print_dec:
    MOV BX, 10
    MOV CX, 0
div_loop:
    MOV DX, 0
    DIV BX                  ; AX = quotient, DX = remainder
    PUSH DX
    INC CX
    CMP AX, 0
    JNE div_loop
prt_loop:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP prt_loop
    RET

label_msg DB '7! (Factorial) = $'
`
    },
    {
      id: "fibonacci",
      title: "4. Fibonacci Sequence Generator",
      tab: "terminal",
      code: `; ===================================================
; Prints the first 12 Fibonacci numbers using loops
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET hdr
    MOV AH, 09h
    INT 21h

    MOV AX, 0               ; F(0)
    MOV BX, 1               ; F(1)
    MOV CX, 12              ; Count

fib_loop:
    PUSH AX
    PUSH BX
    PUSH CX
    CALL print_num
    MOV DL, ' '
    MOV AH, 02h
    INT 21h
    POP CX
    POP BX
    POP AX

    MOV DX, AX
    ADD DX, BX              ; DX = F(n-1) + F(n)
    MOV AX, BX              ; shift forward
    MOV BX, DX
    LOOP fib_loop

    MOV AH, 4Ch
    INT 21h

print_num:
    MOV SI, 10
    MOV CX, 0
p_div:
    MOV DX, 0
    DIV SI
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_div
p_out:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_out
    RET

hdr DB 'Fibonacci(12): $'
`
    },
    {
      id: "bubblesort",
      title: "5. Bubble Sort Array in Memory",
      tab: "terminal",
      code: `; ===================================================
; Sorts a byte array in-place using Bubble Sort
; Demonstrates indexed addressing, CMP, XCHG, loops
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET msg_before
    MOV AH, 09h
    INT 21h
    CALL print_arr

    MOV CX, 7               ; Outer loop (N-1 passes)
outer:
    PUSH CX
    MOV SI, OFFSET arr
inner:
    MOV AL, [SI]
    MOV BL, [SI+1]
    CMP AL, BL
    JBE no_swap
    MOV [SI], BL
    MOV [SI+1], AL
no_swap:
    INC SI
    LOOP inner
    POP CX
    LOOP outer

    MOV DX, OFFSET msg_after
    MOV AH, 09h
    INT 21h
    CALL print_arr
    HLT

print_arr:
    MOV SI, OFFSET arr
    MOV CX, 8
pa_loop:
    MOV AL, [SI]
    ADD AL, '0'
    MOV DL, AL
    MOV AH, 02h
    INT 21h
    MOV DL, ' '
    MOV AH, 02h
    INT 21h
    INC SI
    LOOP pa_loop
    MOV DL, 0Dh
    INT 21h
    MOV DL, 0Ah
    INT 21h
    RET

arr        DB 7, 2, 9, 1, 5, 8, 3, 4
msg_before DB 'Before: $'
msg_after  DB 'After : $'
`
    },
    {
      id: "strings",
      title: "6. String Copy (REP MOVSB & DF Flag)",
      tab: "terminal",
      code: `; ===================================================
; Hardware string copy using REP MOVSB & CLD
; ===================================================
ORG 100h

start:
    CLD                     ; Direction forward (DF = 0)
    MOV SI, OFFSET src
    MOV DI, OFFSET dst
    MOV CX, 24              ; Byte count
    REP MOVSB               ; Copy CX bytes from DS:SI -> ES:DI

    MOV DX, OFFSET dst
    MOV AH, 09h
    INT 21h
    HLT

src DB 'Copied via REP MOVSB!  ', '$'
dst DB 32 DUP(' ')
`
    },
    {
      id: "traffic",
      title: "7. Traffic Light Controller (Port 06h)",
      tab: "hardware",
      code: `; ===================================================
; Virtual Traffic Light Controller on I/O Port 0x06
; Switch to the "I/O Devices" tab & Run at 500 Hz!
; Bits 0-2: N/S (R/Y/G) | Bits 3-5: E/W (R/Y/G)
; ===================================================
ORG 100h

start:
    ; Phase 1: N/S GREEN, E/W RED  (00001100b = 0Ch)
    MOV AL, 0Ch
    OUT 06h, AL
    CALL delay

    ; Phase 2: N/S YELLOW, E/W RED (00001010b = 0Ah)
    MOV AL, 0Ah
    OUT 06h, AL
    CALL short_delay

    ; Phase 3: N/S RED, E/W GREEN  (00100001b = 21h)
    MOV AL, 21h
    OUT 06h, AL
    CALL delay

    ; Phase 4: N/S RED, E/W YELLOW (00010001b = 11h)
    MOV AL, 11h
    OUT 06h, AL
    CALL short_delay

    JMP start

delay:
    MOV CX, 400
d1: NOP
    LOOP d1
    RET

short_delay:
    MOV CX, 160
d2: NOP
    LOOP d2
    RET
`
    },
    {
      id: "led_7seg",
      title: "8. LED Chaser, Switches & 7-Segment",
      tab: "hardware",
      code: `; ===================================================
; Drives LED Bar (Port 04h), 7-Segment (Port 15h dec)
; & mirrors DIP Switches (Port 05h) to MSB 7-Seg!
; Open "I/O Devices" tab and Run at 500 Hz.
; ===================================================
ORG 100h

start:
    MOV BL, 01h             ; LED pattern
    MOV BH, 0               ; Counter 0..99

loop_main:
    OUT 04h, BL             ; Light LEDs
    ROL BL, 1               ; Rotate pattern left

    MOV AL, BH
    OUT 15h, AL             ; Decimal counter on 7-seg

    IN  AL, 05h             ; Read DIP switches
    OUT 14h, AL             ; Show switches in hex on right digits

    INC BH
    CMP BH, 100
    JB  wait_step
    MOV BH, 0

wait_step:
    MOV CX, 150
w1: NOP
    LOOP w1
    JMP loop_main
`
    },
    {
      id: "stepper",
      title: "9. 4-Phase Stepper Motor (Port 07h)",
      tab: "hardware",
      code: `; ===================================================
; Half-step rotation of Stepper Motor on Port 0x07
; Open "I/O Devices" tab and Run at 500 Hz or 5 kHz!
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET seq
    MOV CX, 8

next_step:
    MOV AL, [SI]
    OUT 07h, AL             ; Energize coils A..D
    INC SI

    PUSH CX
    MOV CX, 120
d_loop:
    NOP
    LOOP d_loop
    POP CX

    LOOP next_step
    JMP start

seq DB 0001b, 0011b, 0010b, 0110b, 0100b, 1100b, 1000b, 1001b
`
    },
    {
      id: "lcd",
      title: "10. 16x2 Character LCD (Ports 08h/09h)",
      tab: "hardware",
      code: `; ===================================================
; Writes two lines to the virtual 16x2 Character LCD
; Port 08h = Command | Port 09h = ASCII Character
; Open "I/O Devices" tab to watch it print!
; ===================================================
ORG 100h

start:
    MOV AL, 01h             ; Clear LCD
    OUT 08h, AL

    MOV AL, 80h             ; Row 0, Col 0
    OUT 08h, AL
    MOV SI, OFFSET line1
    CALL lcd_print

    MOV AL, 0C0h            ; Row 1, Col 0
    OUT 08h, AL
    MOV SI, OFFSET line2
    CALL lcd_print
    HLT

lcd_print:
    MOV AL, [SI]
    CMP AL, 0
    JE  lp_done
    OUT 09h, AL
    INC SI
    JMP lcd_print
lp_done:
    RET

line1 DB 'INTEL 8086 READY', 0
line2 DB 'LCD I/O 08h/09h!', 0
`
    },
    {
      id: "graphics",
      title: "11. Graphics Pattern (VGA Mode 13h)",
      tab: "graphics",
      code: `; ===================================================
; Draws a colorful diagonal pattern to VGA Mode 13h
; Video RAM starts at A000:0000 (320 x 200 pixels)
; Switch to "Graphics (320x200)" tab & Run in Turbo!
; ===================================================
ORG 100h

start:
    MOV AX, 0013h           ; Set Mode 13h (320x200)
    INT 10h

    MOV AX, 0A000h
    MOV ES, AX
    MOV DI, 0

    MOV BX, 0               ; Y = 0..199
row_loop:
    MOV CX, 320             ; X = 0..319
    MOV DX, 0
col_loop:
    MOV AX, BX
    XOR AX, DX              ; XOR pattern
    ADD AL, 32              ; Shift into rainbow palette
    MOV ES:[DI], AL
    INC DI
    INC DX
    LOOP col_loop

    INC BX
    CMP BX, 200
    JB  row_loop
    HLT
`
    },
    {
      id: "echo",
      title: "12. Interactive Input & Uppercase Echo",
      tab: "terminal",
      code: `; ===================================================
; Reads a line from keyboard (INT 21h AH=0Ah)
; Converts lowercase letters to UPPERCASE and prints!
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET prompt
    MOV AH, 09h
    INT 21h

    MOV DX, OFFSET buf
    MOV AH, 0Ah             ; Buffered keyboard input
    INT 21h

    MOV DX, OFFSET reply
    MOV AH, 09h
    INT 21h

    MOV CL, [buf + 1]       ; Actual characters typed
    MOV CH, 0
    CMP CX, 0
    JE  done
    MOV SI, OFFSET buf + 2

conv_loop:
    MOV AL, [SI]
    CMP AL, 'a'
    JB  emit
    CMP AL, 'z'
    JA  emit
    SUB AL, 32              ; Convert a..z -> A..Z
emit:
    MOV DL, AL
    MOV AH, 02h
    INT 21h
    INC SI
    LOOP conv_loop

done:
    MOV AH, 4Ch
    INT 21h

prompt DB 'Type a message and press Enter: $'
reply  DB 'Uppercase: $'
buf    DB 40, 0, 42 DUP(0)
`
    },
    {
      id: "prime",
      title: "13. Prime Number Checker",
      tab: "terminal",
      code: `; ===================================================
; Checks whether N = 29 is Prime or Composite
; Uses trial division loop with DIV and remainder check
; ===================================================
ORG 100h

start:
    MOV AX, [num]
    CMP AX, 2
    JB  not_prime
    JE  is_prime

    MOV BX, 2               ; Divisor starts at 2
check_loop:
    MOV AX, BX
    MUL BX                  ; AX = BX * BX
    CMP AX, [num]
    JA  is_prime            ; No divisor <= sqrt(N) -> prime!

    MOV AX, [num]
    MOV DX, 0
    DIV BX                  ; DX = num % BX
    CMP DX, 0
    JE  not_prime
    INC BX
    JMP check_loop

is_prime:
    MOV DX, OFFSET msg_yes
    JMP print_out
not_prime:
    MOV DX, OFFSET msg_no
print_out:
    MOV AH, 09h
    INT 21h
    HLT

num     DW 29
msg_yes DB '29 is PRIME!$'
msg_no  DB '29 is NOT prime.$'
`
    },
    {
      id: "palindrome",
      title: "14. Palindrome String Checker",
      tab: "terminal",
      code: `; ===================================================
; Two-pointer check: verifies whether 'RACECAR'
; reads the same forward and backward.
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET word_str
    MOV DI, OFFSET word_str + 6   ; Last character (length 7)

pal_loop:
    CMP SI, DI
    JAE yes_pal
    MOV AL, [SI]
    MOV BL, [DI]
    CMP AL, BL
    JNE no_pal
    INC SI
    DEC DI
    JMP pal_loop

yes_pal:
    MOV DX, OFFSET msg_yes
    JMP done
no_pal:
    MOV DX, OFFSET msg_no
done:
    MOV AH, 09h
    INT 21h
    HLT

word_str DB 'RACECAR'
msg_yes  DB 'RACECAR is a PALINDROME!$'
msg_no   DB 'Not a palindrome.$'
`
    },
    {
      id: "hex_print",
      title: "15. Print AX in Hex & Binary (ROL)",
      tab: "terminal",
      code: `; ===================================================
; Prints AX = 0CAFEh as both HEX and 16-bit BINARY
; using bit rotation (ROL) and ASCII conversion.
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET h_lbl
    MOV AH, 09h
    INT 21h
    MOV AX, 0CAFEh
    CALL print_hex

    MOV DX, OFFSET b_lbl
    MOV AH, 09h
    INT 21h
    MOV AX, 0CAFEh
    CALL print_bin
    HLT

print_hex:
    MOV BX, AX
    MOV CX, 4
ph_loop:
    PUSH CX
    MOV CL, 4
    ROL BX, CL
    POP CX
    MOV DL, BL
    AND DL, 0Fh
    ADD DL, '0'
    CMP DL, '9'
    JBE ph_out
    ADD DL, 7               ; 'A'-'F'
ph_out:
    MOV AH, 02h
    INT 21h
    LOOP ph_loop
    RET

print_bin:
    MOV BX, AX
    MOV CX, 16
pb_loop:
    ROL BX, 1
    MOV DL, '0'
    ADC DL, 0               ; Add Carry Flag (0 or 1)
    MOV AH, 02h
    INT 21h
    LOOP pb_loop
    RET

h_lbl DB 'HEX: 0x$'
b_lbl DB 0Dh, 0Ah, 'BIN: $'
`
    },
    {
      id: "calculator",
      title: "16. Arithmetic Calculator (Add/Sub/Mul/Div)",
      tab: "terminal",
      code: `; ===================================================
; Demonstrates 16-bit ADD, SUB, MUL, DIV and prints
; all four results cleanly for A=48, B=6.
; ===================================================
ORG 100h

start:
    ; ADD
    MOV DX, OFFSET s_add
    CALL puts
    MOV AX, [val_a]
    ADD AX, [val_b]
    CALL print_dec

    ; SUB
    MOV DX, OFFSET s_sub
    CALL puts
    MOV AX, [val_a]
    SUB AX, [val_b]
    CALL print_dec

    ; MUL
    MOV DX, OFFSET s_mul
    CALL puts
    MOV AX, [val_a]
    MUL WORD PTR [val_b]
    CALL print_dec

    ; DIV
    MOV DX, OFFSET s_div
    CALL puts
    MOV AX, [val_a]
    MOV DX, 0
    DIV WORD PTR [val_b]
    CALL print_dec
    HLT

puts:
    MOV AH, 09h
    INT 21h
    RET

print_dec:
    MOV BX, 10
    MOV CX, 0
pd_div:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE pd_div
pd_out:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP pd_out
    RET

val_a DW 48
val_b DW 6
s_add DB '48 + 6 = $'
s_sub DB 0Dh, 0Ah, '48 - 6 = $'
s_mul DB 0Dh, 0Ah, '48 * 6 = $'
s_div DB 0Dh, 0Ah, '48 / 6 = $'
`
    },
    {
      id: "bcd_counter",
      title: "17. Packed BCD Counter (DAA -> 00..15)",
      tab: "terminal",
      code: `; ===================================================
; Counts in Packed BCD using DAA instruction
; Each hex digit represents a real decimal digit!
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET hdr
    MOV AH, 09h
    INT 21h

    MOV BL, 00h             ; Packed BCD value
    MOV CX, 16              ; Print 00..15

bcd_loop:
    ; Print high digit
    MOV DL, BL
    PUSH CX
    MOV CL, 4
    SHR DL, CL
    POP CX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h

    ; Print low digit
    MOV DL, BL
    AND DL, 0Fh
    ADD DL, '0'
    INT 21h

    MOV DL, ' '
    INT 21h

    ; Increment using DAA
    MOV AL, BL
    ADD AL, 1
    DAA
    MOV BL, AL
    LOOP bcd_loop
    HLT

hdr DB 'BCD: $'
`
    },
    {
      id: "clock",
      title: "18. Live System Time (INT 21h AH=2Ch)",
      tab: "terminal",
      code: `; ===================================================
; Reads your real system clock via DOS INT 21h/AH=2Ch
; CH = Hours, CL = Minutes, DH = Seconds
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET lbl
    MOV AH, 09h
    INT 21h

    MOV AH, 2Ch             ; Get system time
    INT 21h
    PUSH DX                 ; Save seconds (DH)
    PUSH CX                 ; Save HH:MM (CH:CL)

    POP BX
    MOV AL, BH              ; Hours
    CALL print_2d
    MOV DL, ':'
    MOV AH, 02h
    INT 21h
    MOV AL, BL              ; Minutes
    CALL print_2d
    MOV DL, ':'
    MOV AH, 02h
    INT 21h
    POP DX
    MOV AL, DH              ; Seconds
    CALL print_2d
    HLT

print_2d:
    MOV AH, 0
    MOV BH, 10
    DIV BH                  ; AL = tens, AH = ones
    PUSH AX
    MOV DL, AL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    POP AX
    MOV DL, AH
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    RET

lbl DB 'System Time: $'
`
    },
    {
      id: "gcd",
      title: "19. GCD (Euclidean Algorithm)",
      tab: "terminal",
      code: `; ===================================================
; Computes GCD(48, 18) = 6 using Euclid's algorithm
; ===================================================
ORG 100h

start:
    MOV AX, [num_a]         ; A = 48
    MOV BX, [num_b]         ; B = 18

gcd_loop:
    CMP BX, 0
    JE  gcd_done
    MOV DX, 0
    DIV BX                  ; AX = A / B, DX = A % B
    MOV AX, BX              ; A = B
    MOV BX, DX              ; B = remainder
    JMP gcd_loop

gcd_done:
    PUSH AX                 ; Save GCD result
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    ADD AL, '0'
    MOV DL, AL
    MOV AH, 02h
    INT 21h
    HLT

num_a DW 48
num_b DW 18
msg   DB 'GCD(48, 18) = $'
`
    },
    {
      id: "minmax",
      title: "20. Array Min, Max & Sum",
      tab: "terminal",
      code: `; ===================================================
; Scans an array of 6 bytes to find MIN, MAX, and SUM
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET nums
    MOV CX, 6
    MOV BL, [SI]            ; BL = min
    MOV BH, [SI]            ; BH = max
    MOV AX, 0               ; AX = sum

scan:
    MOV DL, [SI]
    CMP DL, BL
    JAE not_min
    MOV BL, DL
not_min:
    CMP DL, BH
    JBE not_max
    MOV BH, DL
not_max:
    MOV DH, 0
    ADD AX, DX
    INC SI
    LOOP scan

    PUSH AX                 ; Save sum
    PUSH BX                 ; Save min/max

    MOV DX, OFFSET s_min
    MOV AH, 09h
    INT 21h
    POP BX
    PUSH BX
    MOV DL, BL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h

    MOV DX, OFFSET s_max
    MOV AH, 09h
    INT 21h
    POP BX
    MOV DL, BH
    ADD DL, '0'
    MOV AH, 02h
    INT 21h

    MOV DX, OFFSET s_sum
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET

nums  DB 4, 9, 2, 7, 1, 8
s_min DB 'Min: $'
s_max DB '  Max: $'
s_sum DB '  Sum: $'
`
    },
    {
      id: "reverse_stack",
      title: "21. Reverse a String Using Stack",
      tab: "terminal",
      code: `; ===================================================
; Reverses 'INTEL 8086' by pushing every character
; onto the stack (LIFO) and popping it back!
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET lbl_orig
    MOV AH, 09h
    INT 21h
    MOV DX, OFFSET text
    INT 21h

    MOV SI, OFFSET text
    MOV CX, 10
push_loop:
    MOV AL, [SI]
    MOV AH, 0
    PUSH AX
    INC SI
    LOOP push_loop

    MOV DX, OFFSET lbl_rev
    MOV AH, 09h
    INT 21h

    MOV CX, 10
pop_loop:
    POP DX
    MOV AH, 02h
    INT 21h
    LOOP pop_loop
    HLT

text     DB 'INTEL 8086$'
lbl_orig DB 'Original: $'
lbl_rev  DB 0Dh, 0Ah, 'Reversed: $'
`
    },
    {
      id: "vowel_count",
      title: "22. Vowel Counter (AEIOU)",
      tab: "terminal",
      code: `; ===================================================
; Counts uppercase vowels (A, E, I, O, U) in a string
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET phrase
    MOV BX, 0               ; Vowel counter

v_loop:
    MOV AL, [SI]
    CMP AL, 0
    JE  v_done
    CMP AL, 'A'
    JE  is_v
    CMP AL, 'E'
    JE  is_v
    CMP AL, 'I'
    JE  is_v
    CMP AL, 'O'
    JE  is_v
    CMP AL, 'U'
    JE  is_v
    JMP next_ch
is_v:
    INC BX
next_ch:
    INC SI
    JMP v_loop

v_done:
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    MOV DL, BL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    HLT

phrase DB 'HELLO WORLD 8086 CPU', 0
msg    DB 'Vowels in "HELLO WORLD 8086 CPU": $'
`
    },
    {
      id: "mul_table",
      title: "23. Multiplication Table (7 x 1..10)",
      tab: "terminal",
      code: `; ===================================================
; Prints the 7 times table (7 x 1 through 7 x 10)
; ===================================================
ORG 100h

start:
    MOV CX, 1               ; i = 1..10
tbl_loop:
    PUSH CX
    MOV DX, OFFSET prefix
    MOV AH, 09h
    INT 21h
    POP CX

    MOV AX, CX
    CALL print_dec

    PUSH CX
    MOV DX, OFFSET eq_str
    MOV AH, 09h
    INT 21h
    POP CX

    MOV AX, CX
    MOV BX, 7
    MUL BX
    CALL print_dec

    MOV DL, 0Dh
    MOV AH, 02h
    INT 21h
    MOV DL, 0Ah
    INT 21h

    INC CX
    CMP CX, 10
    JBE tbl_loop
    HLT

print_dec:
    PUSH CX
    MOV BX, 10
    MOV CX, 0
t_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE t_d
t_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP t_o
    POP CX
    RET

prefix DB '7 x $'
eq_str DB ' = $'
`
    },
    {
      id: "custom_ivt",
      title: "24. Custom Interrupt Handler (IVT 60h)",
      tab: "terminal",
      code: `; ===================================================
; Installs a real custom Interrupt Service Routine
; into the IVT at 0000:(60h * 4) and invokes INT 60h!
; ===================================================
ORG 100h

start:
    CLI                     ; Disable interrupts while updating IVT
    MOV AX, 0
    MOV ES, AX              ; ES points to IVT segment 0000h
    MOV WORD PTR ES:[0180h], OFFSET my_isr  ; 60h * 4 = 0180h
    MOV ES:[0182h], CS                      ; Segment at 0182h
    STI

    INT 60h                 ; Trigger our custom interrupt!
    HLT

my_isr:
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    IRET                    ; Return from interrupt (pops IP, CS, FLAGS)

msg DB 'Hello from custom INT 60h ISR!$'
`
    },
    {
      id: "sierpinski",
      title: "25. Sierpinski Fractal (Mode 13h Graphics)",
      tab: "graphics",
      code: `; ===================================================
; Draws a Sierpinski Triangle fractal in VGA Mode 13h!
; Formula: if (X & Y) == 0, plot colored pixel.
; Switch to "Graphics" tab and Run in Turbo mode!
; ===================================================
ORG 100h

start:
    MOV AX, 0013h           ; Set 320x200 256-color mode
    INT 10h

    MOV AX, 0A000h
    MOV ES, AX
    MOV DI, 0

    MOV BX, 0               ; Y = 0..199
y_loop:
    MOV DX, 0               ; X = 0..319
x_loop:
    MOV AX, DX
    AND AX, BX              ; (X & Y)
    CMP AX, 0
    JNE skip_px
    MOV AX, DX
    ADD AX, BX
    ADD AL, 48              ; Rainbow fractal color
    MOV ES:[DI], AL
skip_px:
    INC DI
    INC DX
    CMP DX, 320
    JB  x_loop

    INC BX
    CMP BX, 200
    JB  y_loop
    HLT
`
    },
    {
      id: "diamond",
      title: "26. ASCII Star Diamond (Nested Loops)",
      tab: "terminal",
      code: `; ===================================================
; Draws a symmetric ASCII diamond using nested loops
; ===================================================
ORG 100h

start:
    MOV CX, 5               ; Top half (rows 0..4)
    MOV BX, 0
top_half:
    PUSH CX
    MOV AX, 4
    SUB AX, BX              ; Spaces = 4 - row
    CALL print_spaces
    MOV AX, BX
    SHL AX, 1
    INC AX                  ; Stars = 2*row + 1
    CALL print_stars
    CALL newline
    INC BX
    POP CX
    LOOP top_half

    MOV CX, 4               ; Bottom half (rows 3..0)
    MOV BX, 3
bot_half:
    PUSH CX
    MOV AX, 4
    SUB AX, BX
    CALL print_spaces
    MOV AX, BX
    SHL AX, 1
    INC AX
    CALL print_stars
    CALL newline
    DEC BX
    POP CX
    LOOP bot_half
    HLT

print_spaces:
    CMP AX, 0
    JE  ps_done
    MOV CX, AX
ps_l:
    MOV DL, ' '
    MOV AH, 02h
    INT 21h
    LOOP ps_l
ps_done:
    RET

print_stars:
    MOV CX, AX
pt_l:
    MOV DL, '*'
    MOV AH, 02h
    INT 21h
    LOOP pt_l
    RET

newline:
    MOV DL, 0Dh
    MOV AH, 02h
    INT 21h
    MOV DL, 0Ah
    INT 21h
    RET
`
    },
    {
      id: "checkerboard",
      title: "27. VGA Color Checkerboard (B800:0000)",
      tab: "terminal",
      code: `; ===================================================
; Draws a vibrant colored checkerboard directly into
; CGA/VGA text video RAM (B800:0000)!
; ===================================================
ORG 100h

start:
    MOV AX, 0B800h
    MOV ES, AX
    MOV DI, 0

    MOV BX, 0               ; Row 0..11
cb_row:
    MOV CX, 40              ; Col 0..39
    MOV DX, 0
cb_col:
    MOV AX, BX
    ADD AX, DX
    AND AX, 1               ; Alternate (row + col) & 1
    CMP AX, 0
    JE  color_a
    MOV AH, 1Bh             ; Blue bg + Light Cyan fg
    JMP write_cell
color_a:
    MOV AH, 5Eh             ; Magenta bg + Yellow fg
write_cell:
    MOV AL, 23h             ; '#' character
    MOV ES:[DI], AX
    ADD DI, 2
    INC DX
    LOOP cb_col

    ADD DI, 80              ; Skip right 40 cols (40*2 bytes)
    INC BX
    CMP BX, 12
    JB  cb_row
    HLT
`
    },
    {
      id: "caesar",
      title: "28. Caesar Cipher Encrypt & Decrypt",
      tab: "terminal",
      code: `; ===================================================
; Encrypts 'HELLO' with Caesar shift +3 -> 'KHOOR',
; then decrypts it back (-3) -> 'HELLO'!
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET lbl_enc
    MOV AH, 09h
    INT 21h

    ; Encrypt (+3)
    MOV SI, OFFSET msg
    MOV CX, 5
enc_l:
    ADD BYTE PTR [SI], 3
    MOV DL, [SI]
    MOV AH, 02h
    INT 21h
    INC SI
    LOOP enc_l

    MOV DX, OFFSET lbl_dec
    MOV AH, 09h
    INT 21h

    ; Decrypt (-3)
    MOV SI, OFFSET msg
    MOV CX, 5
dec_l:
    SUB BYTE PTR [SI], 3
    MOV DL, [SI]
    MOV AH, 02h
    INT 21h
    INC SI
    LOOP dec_l
    HLT

msg     DB 'HELLO'
lbl_enc DB 'Encrypted (+3): $'
lbl_dec DB 0Dh, 0Ah, 'Decrypted (-3): $'
`
    },
    {
      id: "power",
      title: "29. Power Calculator (2^10 = 1024)",
      tab: "terminal",
      code: `; ===================================================
; Computes 2^10 = 1024 using repeated multiplication
; ===================================================
ORG 100h

start:
    MOV AX, 1               ; Result accumulator
    MOV BX, 2               ; Base = 2
    MOV CX, 10              ; Exponent = 10

pow_loop:
    MUL BX                  ; AX = AX * 2
    LOOP pow_loop

    PUSH AX
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_div:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_div
p_out:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_out
    RET

msg DB '2^10 = $'
`
    },
    {
      id: "knight_rider",
      title: "30. Knight Rider LED Scanner (Port 04h)",
      tab: "hardware",
      code: `; ===================================================
; Classic bouncing Knight Rider scanner on the 8-Bit
; LED bar (Port 04h)! Switch to "I/O Devices" & Run!
; ===================================================
ORG 100h

start:
    MOV AL, 01h             ; Start at LED D0
scan_left:
    OUT 04h, AL
    CALL wait_short
    SHL AL, 1
    CMP AL, 80h
    JNE scan_left

scan_right:
    OUT 04h, AL
    CALL wait_short
    SHR AL, 1
    CMP AL, 01h
    JNE scan_right
    JMP scan_left

wait_short:
    MOV CX, 80
ws_l:
    NOP
    LOOP ws_l
    RET
`
    },
    {
      id: "lcm",
      title: "31. LCM of Two Numbers (12, 18 = 36)",
      tab: "terminal",
      code: `; ===================================================
; Computes LCM(12, 18) = (12 * 18) / GCD(12, 18) = 36
; ===================================================
ORG 100h

start:
    MOV AX, [a]
    MOV BX, [b]
gcd_l:
    CMP BX, 0
    JE  gcd_ok
    MOV DX, 0
    DIV BX
    MOV AX, BX
    MOV BX, DX
    JMP gcd_l
gcd_ok:
    MOV CX, AX              ; CX = GCD
    MOV AX, [a]
    MUL WORD PTR [b]        ; AX = a * b
    MOV DX, 0
    DIV CX                  ; AX = LCM
    PUSH AX
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET

a   DW 12
b   DW 18
msg DB 'LCM(12, 18) = $'
`
    },
    {
      id: "isqrt",
      title: "32. Integer Square Root (sqrt(144) = 12)",
      tab: "terminal",
      code: `; ===================================================
; Finds integer sqrt(144) by testing 1^2, 2^2, 3^2...
; ===================================================
ORG 100h

start:
    MOV BX, 1
sq_loop:
    MOV AX, BX
    MUL BX
    CMP AX, [target]
    JE  sq_found
    JA  sq_prev
    INC BX
    JMP sq_loop
sq_prev:
    DEC BX
sq_found:
    PUSH BX
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET

target DW 144
msg    DB 'sqrt(144) = $'
`
    },
    {
      id: "sum_digits",
      title: "33. Sum of Digits (1234 -> 10)",
      tab: "terminal",
      code: `; ===================================================
; Computes sum of digits of 1234: 1 + 2 + 3 + 4 = 10
; ===================================================
ORG 100h

start:
    MOV AX, 1234
    MOV BX, 10
    MOV CX, 0               ; Sum accumulator
sd_loop:
    CMP AX, 0
    JE  sd_done
    MOV DX, 0
    DIV BX                  ; DX = last digit
    ADD CX, DX
    JMP sd_loop
sd_done:
    PUSH CX
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET

msg DB 'Sum of digits(1234) = $'
`
    },
    {
      id: "reverse_num",
      title: "34. Reverse Digits (1234 -> 4321)",
      tab: "terminal",
      code: `; ===================================================
; Reverses decimal digits of 1234 -> 4321
; ===================================================
ORG 100h

start:
    MOV AX, 1234
    MOV BX, 10
    MOV CX, 0               ; Reversed number
rn_loop:
    CMP AX, 0
    JE  rn_done
    MOV DX, 0
    DIV BX                  ; DX = digit, AX = rest
    PUSH AX
    PUSH DX
    MOV AX, CX
    MUL BX                  ; rev = rev * 10
    POP DX
    ADD AX, DX              ; rev = rev + digit
    MOV CX, AX
    POP AX
    JMP rn_loop
rn_done:
    PUSH CX
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET

msg DB 'Reverse(1234) = $'
`
    },
    {
      id: "armstrong",
      title: "35. Armstrong Number Checker (153)",
      tab: "terminal",
      code: `; ===================================================
; Checks if 153 is an Armstrong number:
; 1^3 + 5^3 + 3^3 = 1 + 125 + 27 = 153!
; ===================================================
ORG 100h

start:
    MOV AX, [num]
    MOV BX, 10
    MOV CX, 0               ; Sum of cubes
arm_loop:
    CMP AX, 0
    JE  arm_done
    MOV DX, 0
    DIV BX                  ; DX = digit
    PUSH AX
    MOV AX, DX
    MOV DI, DX              ; Save digit before MUL clears DX!
    MUL DI                  ; d^2
    MUL DI                  ; d^3
    ADD CX, AX
    POP AX
    JMP arm_loop

arm_done:
    CMP CX, [num]
    JE  is_arm
    MOV DX, OFFSET m_no
    JMP out_m
is_arm:
    MOV DX, OFFSET m_yes
out_m:
    MOV AH, 09h
    INT 21h
    HLT

num   DW 153
m_yes DB '153 is an ARMSTRONG number!$'
m_no  DB '153 is NOT Armstrong.$'
`
    },
    {
      id: "leap_year",
      title: "36. Leap Year Checker (2024)",
      tab: "terminal",
      code: `; ===================================================
; Checks leap year rule for 2024:
; Divisible by 400 OR (div by 4 AND not div by 100)
; ===================================================
ORG 100h

start:
    MOV AX, [year]
    MOV DX, 0
    MOV BX, 400
    DIV BX
    CMP DX, 0
    JE  yes_leap

    MOV AX, [year]
    MOV DX, 0
    MOV BX, 100
    DIV BX
    CMP DX, 0
    JE  no_leap

    MOV AX, [year]
    MOV DX, 0
    MOV BX, 4
    DIV BX
    CMP DX, 0
    JE  yes_leap

no_leap:
    MOV DX, OFFSET m_no
    JMP prt
yes_leap:
    MOV DX, OFFSET m_yes
prt:
    MOV AH, 09h
    INT 21h
    HLT

year  DW 2024
m_yes DB '2024 is a LEAP year!$'
m_no  DB '2024 is NOT a leap year.$'
`
    },
    {
      id: "even_odd",
      title: "37. Even / Odd Number Checker",
      tab: "terminal",
      code: `; ===================================================
; Uses TEST AL, 1 to check whether 42 is Even or Odd
; ===================================================
ORG 100h

start:
    MOV AX, 42
    TEST AL, 1              ; Checks least significant bit
    JNZ is_odd
    MOV DX, OFFSET m_even
    JMP show
is_odd:
    MOV DX, OFFSET m_odd
show:
    MOV AH, 09h
    INT 21h
    HLT

m_even DB '42 is EVEN$'
m_odd  DB '42 is ODD$'
`
    },
    {
      id: "linear_search",
      title: "38. Linear Search in Array",
      tab: "terminal",
      code: `; ===================================================
; Searches array [14, 27, 33, 42, 58, 71] for 42
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET arr
    MOV CX, 6
    MOV BX, 0               ; Current index
ls_loop:
    MOV AL, [SI]
    CMP AL, 42
    JE  found
    INC SI
    INC BX
    LOOP ls_loop

    MOV DX, OFFSET m_no
    MOV AH, 09h
    INT 21h
    HLT

found:
    PUSH BX
    MOV DX, OFFSET m_yes
    MOV AH, 09h
    INT 21h
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    HLT

arr   DB 14, 27, 33, 42, 58, 71
m_yes DB 'Found 42 at index: $'
m_no  DB 'Not found.$'
`
    },
    {
      id: "binary_search",
      title: "39. Binary Search in Sorted Array",
      tab: "terminal",
      code: `; ===================================================
; Binary search for target 50 in sorted 8-byte array
; ===================================================
ORG 100h

start:
    MOV BX, 0               ; low = 0
    MOV DX, 7               ; high = 7
bs_loop:
    CMP BX, DX
    JA  not_found
    MOV SI, BX
    ADD SI, DX
    SHR SI, 1               ; mid = (low + high) / 2
    MOV AL, [arr + SI]
    CMP AL, 50
    JE  found
    JB  go_right
    DEC SI
    MOV DX, SI              ; high = mid - 1
    JMP bs_loop
go_right:
    INC SI
    MOV BX, SI              ; low = mid + 1
    JMP bs_loop

found:
    PUSH SI
    MOV DX, OFFSET m_yes
    MOV AH, 09h
    INT 21h
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    HLT

not_found:
    MOV DX, OFFSET m_no
    MOV AH, 09h
    INT 21h
    HLT

arr   DB 10, 20, 30, 40, 50, 60, 70, 80
m_yes DB 'Binary Search: found 50 at index $'
m_no  DB 'Not found.$'
`
    },
    {
      id: "popcount",
      title: "40. Count Set Bits (Popcount of 0xB5)",
      tab: "terminal",
      code: `; ===================================================
; Counts the number of 1-bits in 0xB5 (10110101b = 5)
; ===================================================
ORG 100h

start:
    MOV AL, 0B5h            ; 10110101b -> 5 bits set
    MOV CX, 8
    MOV BL, 0               ; Bit count
pc_loop:
    SHL AL, 1               ; Shift MSB into Carry Flag
    ADC BL, 0               ; Add CF (0 or 1) to count
    LOOP pc_loop

    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    MOV DL, BL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    HLT

msg DB 'Set bits in 0xB5 (10110101b): $'
`
    },
    {
      id: "xor_swap",
      title: "41. XOR Swap Two Registers (No Temp)",
      tab: "terminal",
      code: `; ===================================================
; Swaps AX and BX without a temporary register!
; ===================================================
ORG 100h

start:
    MOV AX, 0003h
    MOV BX, 0009h

    ; Three-XOR swap trick
    XOR AX, BX
    XOR BX, AX
    XOR AX, BX              ; Now AX = 9, BX = 3!

    PUSH BX
    PUSH AX
    MOV DX, OFFSET m_ax
    MOV AH, 09h
    INT 21h
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h

    MOV DX, OFFSET m_bx
    MOV AH, 09h
    INT 21h
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    HLT

m_ax DB 'After XOR Swap -> AX=$'
m_bx DB ', BX=$'
`
    },
    {
      id: "strlen",
      title: "42. String Length Calculator",
      tab: "terminal",
      code: `; ===================================================
; Computes length of null-terminated string
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET str_data
    MOV CX, 0
len_loop:
    MOV AL, [SI]
    CMP AL, 0
    JE  len_done
    INC SI
    INC CX
    JMP len_loop

len_done:
    PUSH CX
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    POP AX
    CALL print_dec
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET

str_data DB 'Intel 8086 Assembly', 0
msg      DB 'Length = $'
`
    },
    {
      id: "strcmp",
      title: "43. String Compare (Match / Mismatch)",
      tab: "terminal",
      code: `; ===================================================
; Compares two strings using REPE CMPSB
; ===================================================
ORG 100h

start:
    CLD
    MOV SI, OFFSET s1
    MOV DI, OFFSET s2
    MOV CX, 5
    REPE CMPSB
    JE  match
    MOV DX, OFFSET m_no
    JMP out_s
match:
    MOV DX, OFFSET m_yes
out_s:
    MOV AH, 09h
    INT 21h
    HLT

s1    DB 'HELLO'
s2    DB 'HELLO'
m_yes DB 'Strings MATCH!$'
m_no  DB 'Strings differ.$'
`
    },
    {
      id: "tolower",
      title: "44. Convert Uppercase to Lowercase",
      tab: "terminal",
      code: `; ===================================================
; Converts 'HELLO 8086 WORLD' to lowercase (+32 ASCII)
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET text
tl_loop:
    MOV AL, [SI]
    CMP AL, '$'
    JE  tl_done
    CMP AL, 'A'
    JB  tl_next
    CMP AL, 'Z'
    JA  tl_next
    ADD AL, 32
    MOV [SI], AL
tl_next:
    INC SI
    JMP tl_loop
tl_done:
    MOV DX, OFFSET text
    MOV AH, 09h
    INT 21h
    HLT

text DB 'HELLO 8086 WORLD$'
`
    },
    {
      id: "word_count",
      title: "45. Count Words in a Sentence",
      tab: "terminal",
      code: `; ===================================================
; Counts space-separated words in a sentence
; ===================================================
ORG 100h

start:
    MOV SI, OFFSET sentence
    MOV BX, 1               ; Start with 1 word
wc_loop:
    MOV AL, [SI]
    CMP AL, 0
    JE  wc_done
    CMP AL, ' '
    JNE wc_next
    INC BX
wc_next:
    INC SI
    JMP wc_loop
wc_done:
    MOV DX, OFFSET msg
    MOV AH, 09h
    INT 21h
    MOV DL, BL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    HLT

sentence DB 'Intel 8086 is pure classic fun', 0
msg      DB 'Word count: $'
`
    },
    {
      id: "collatz",
      title: "46. Collatz Conjecture (6 -> 1)",
      tab: "terminal",
      code: `; ===================================================
; Prints Collatz (3n+1) sequence starting from 6:
; 6 3 10 5 16 8 4 2 1
; ===================================================
ORG 100h

start:
    MOV AX, 6
c_loop:
    PUSH AX
    CALL print_dec
    MOV DL, ' '
    MOV AH, 02h
    INT 21h
    POP AX

    CMP AX, 1
    JE  c_done
    TEST AL, 1
    JNZ c_odd
    SHR AX, 1               ; Even: n = n / 2
    JMP c_loop
c_odd:
    MOV BX, 3
    MUL BX
    INC AX                  ; Odd: n = 3n + 1
    JMP c_loop
c_done:
    HLT

print_dec:
    MOV BX, 10
    MOV CX, 0
p_d:
    MOV DX, 0
    DIV BX
    PUSH DX
    INC CX
    CMP AX, 0
    JNE p_d
p_o:
    POP DX
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    LOOP p_o
    RET
`
    },
    {
      id: "num_pyramid",
      title: "47. Number Pyramid (1 / 12 / 123...)",
      tab: "terminal",
      code: `; ===================================================
; Prints a 5-row number pyramid using nested loops
; ===================================================
ORG 100h

start:
    MOV BX, 1               ; Row 1..5
row_l:
    MOV CX, 1               ; Col 1..row
col_l:
    MOV DL, CL
    ADD DL, '0'
    MOV AH, 02h
    INT 21h
    INC CX
    CMP CX, BX
    JBE col_l

    MOV DL, 0Dh
    INT 21h
    MOV DL, 0Ah
    INT 21h

    INC BX
    CMP BX, 5
    JBE row_l
    HLT
`
    },
    {
      id: "xor_cipher",
      title: "48. XOR Cipher Encrypt & Decrypt",
      tab: "terminal",
      code: `; ===================================================
; Symmetric XOR cipher (key = 0x05):
; Encrypting twice restores the original plaintext!
; ===================================================
ORG 100h

start:
    MOV DX, OFFSET lbl_e
    MOV AH, 09h
    INT 21h
    CALL apply_xor          ; Encrypt

    MOV DX, OFFSET lbl_d
    MOV AH, 09h
    INT 21h
    CALL apply_xor          ; Decrypt back!
    HLT

apply_xor:
    MOV SI, OFFSET msg
    MOV CX, 5
ax_l:
    XOR BYTE PTR [SI], 05h
    MOV DL, [SI]
    MOV AH, 02h
    INT 21h
    INC SI
    LOOP ax_l
    RET

msg   DB 'HELLO'
lbl_e DB 'XOR Enc: $'
lbl_d DB 0Dh, 0Ah, 'XOR Dec: $'
`
    },
    {
      id: "concentric_gfx",
      title: "49. Concentric Rectangles (Mode 13h)",
      tab: "graphics",
      code: `; ===================================================
; Draws colorful nested rectangles in VGA Mode 13h!
; Switch to "Graphics" tab and Run in Turbo mode.
; ===================================================
ORG 100h

start:
    MOV AX, 0013h
    INT 10h

    MOV AX, 0A000h
    MOV ES, AX
    MOV DI, 0

    MOV BX, 0               ; Y = 0..199
gy:
    MOV DX, 0               ; X = 0..319
gx:
    ; Compute min distance to screen border
    MOV AX, DX
    MOV CX, 319
    SUB CX, DX
    CMP CX, AX
    JAE x_ok
    MOV AX, CX
x_ok:
    MOV CX, BX
    CMP CX, AX
    JAE y1_ok
    MOV AX, CX
y1_ok:
    MOV CX, 199
    SUB CX, BX
    CMP CX, AX
    JAE y2_ok
    MOV AX, CX
y2_ok:
    ADD AL, 32
    MOV ES:[DI], AL
    INC DI
    INC DX
    CMP DX, 320
    JB  gx

    INC BX
    CMP BX, 200
    JB  gy
    HLT
`
    },
    {
      id: "bin_counter_hw",
      title: "50. Binary Counter on LEDs & 7-Seg",
      tab: "hardware",
      code: `; ===================================================
; Counts 0..255 in binary on LEDs (Port 04h) AND in
; decimal on the 7-Segment Display (Port 15h)!
; Open "I/O Devices" tab and Run at 500 Hz!
; ===================================================
ORG 100h

start:
    MOV BL, 0
cnt_loop:
    MOV AL, BL
    OUT 04h, AL             ; Show binary on 8 LEDs
    OUT 15h, AL             ; Show decimal 0..255 on 7-Segment

    MOV CX, 100
d_l:
    NOP
    LOOP d_l

    INC BL
    JMP cnt_loop
`
    }
  ];
})(window);
