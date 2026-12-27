/* ============================================================================
   Intel 8086 Reference Data (Instructions, Interrupts, I/O Ports, Addressing)
   ============================================================================ */
(function (global) {
  "use strict";

  global.REFERENCE_8086 = [
    // Instructions
    { cat: "instructions", group: "Data Transfer", syntax: "MOV dst, src", desc: "Copies byte or word from source to destination.", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "PUSH src / POP dst", desc: "Pushes/pops 16-bit operand onto/from stack (SS:SP).", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "XCHG a, b", desc: "Swaps values of two operands (reg/reg or reg/mem).", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "LEA reg16, [mem]", desc: "Loads effective offset address into 16-bit register.", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "LDS / LES reg16, [mem]", desc: "Loads 32-bit far pointer (offset into reg, seg into DS/ES).", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "IN AL/AX, port/DX", desc: "Reads byte or word from I/O port into AL/AX.", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "OUT port/DX, AL/AX", desc: "Writes byte or word from AL/AX to I/O port.", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "XLAT", desc: "Table lookup: AL = DS:[BX + AL].", flags: "None" },
    { cat: "instructions", group: "Data Transfer", syntax: "CBW / CWD", desc: "Sign-extends AL -> AX (CBW) or AX -> DX:AX (CWD).", flags: "None" },

    { cat: "instructions", group: "Arithmetic", syntax: "ADD / ADC dst, src", desc: "Adds source (and CF for ADC) to destination.", flags: "O S Z A P C" },
    { cat: "instructions", group: "Arithmetic", syntax: "SUB / SBB dst, src", desc: "Subtracts source (and CF for SBB) from destination.", flags: "O S Z A P C" },
    { cat: "instructions", group: "Arithmetic", syntax: "CMP a, b", desc: "Subtracts b from a without storing result (sets flags).", flags: "O S Z A P C" },
    { cat: "instructions", group: "Arithmetic", syntax: "INC / DEC dst", desc: "Increments/decrements operand by 1 (preserves CF).", flags: "O S Z A P" },
    { cat: "instructions", group: "Arithmetic", syntax: "MUL / IMUL src", desc: "Unsigned/signed multiply. 8-bit: AL*src->AX; 16-bit: AX*src->DX:AX.", flags: "O C" },
    { cat: "instructions", group: "Arithmetic", syntax: "DIV / IDIV src", desc: "Unsigned/signed divide. 8-bit: AX/src -> AL(Q), AH(R); 16-bit: DX:AX/src -> AX(Q), DX(R).", flags: "Undef" },
    { cat: "instructions", group: "Arithmetic", syntax: "NEG dst", desc: "Two's complement negation (0 - dst).", flags: "O S Z A P C" },
    { cat: "instructions", group: "Arithmetic", syntax: "DAA / DAS / AAA / AAS", desc: "Decimal / ASCII adjust AL after packed/unpacked BCD add/sub.", flags: "A C (S Z P)" },

    { cat: "instructions", group: "Logic & Shifts", syntax: "AND / OR / XOR dst, src", desc: "Bitwise logical operations; clears CF and OF.", flags: "S Z P (O=C=0)" },
    { cat: "instructions", group: "Logic & Shifts", syntax: "TEST a, b", desc: "Bitwise AND without modifying destination.", flags: "S Z P (O=C=0)" },
    { cat: "instructions", group: "Logic & Shifts", syntax: "NOT dst", desc: "One's complement bitwise inversion.", flags: "None" },
    { cat: "instructions", group: "Logic & Shifts", syntax: "SHL / SAL / SHR / SAR dst, cnt", desc: "Logical/arithmetic bit shift by 1 or CL.", flags: "O S Z P C" },
    { cat: "instructions", group: "Logic & Shifts", syntax: "ROL / ROR / RCL / RCR dst, cnt", desc: "Bit rotation (with or without carry flag) by 1 or CL.", flags: "O C" },

    { cat: "instructions", group: "String Operations", syntax: "MOVSB / MOVSW", desc: "Copies byte/word from DS:[SI] to ES:[DI], advances SI/DI per DF.", flags: "None" },
    { cat: "instructions", group: "String Operations", syntax: "CMPSB / CMPSW", desc: "Compares DS:[SI] with ES:[DI], advances SI/DI.", flags: "O S Z A P C" },
    { cat: "instructions", group: "String Operations", syntax: "SCASB / SCASW", desc: "Compares AL/AX with ES:[DI], advances DI.", flags: "O S Z A P C" },
    { cat: "instructions", group: "String Operations", syntax: "LODSB / LODSW / STOSB / STOSW", desc: "Loads AL/AX from DS:[SI] or stores AL/AX to ES:[DI].", flags: "None" },
    { cat: "instructions", group: "String Operations", syntax: "REP / REPE / REPNE", desc: "Prefix repeating string instruction CX times (or until ZF match).", flags: "String" },

    { cat: "instructions", group: "Control Flow", syntax: "JMP target", desc: "Unconditional jump (short, near, or indirect).", flags: "None" },
    { cat: "instructions", group: "Control Flow", syntax: "JE/JZ, JNE/JNZ", desc: "Jump if equal (ZF=1) / not equal (ZF=0).", flags: "None" },
    { cat: "instructions", group: "Control Flow", syntax: "JC/JB, JNC/JAE, JA, JBE", desc: "Unsigned comparison jumps (below / above).", flags: "None" },
    { cat: "instructions", group: "Control Flow", syntax: "JL, JLE, JG, JGE", desc: "Signed comparison jumps (less / greater).", flags: "None" },
    { cat: "instructions", group: "Control Flow", syntax: "LOOP / LOOPE / LOOPNE / JCXZ", desc: "Decrements CX and jumps while CX!=0 (and ZF condition).", flags: "None" },
    { cat: "instructions", group: "Control Flow", syntax: "CALL / RET / RETF", desc: "Calls subroutine pushing IP (and CS) onto stack; returns.", flags: "None" },
    { cat: "instructions", group: "Control Flow", syntax: "INT imm8 / IRET", desc: "Invokes software/BIOS/DOS interrupt vector or returns from one.", flags: "I T (IRET: all)" },
    { cat: "instructions", group: "Control Flow", syntax: "CLC / STC / CMC / CLD / STD / CLI / STI", desc: "Clear/set/complement CF, DF, IF flags.", flags: "C / D / I" },
    { cat: "instructions", group: "Control Flow", syntax: "NOP / HLT", desc: "No operation / halt CPU execution.", flags: "None" },

    // Interrupts
    { cat: "interrupts", group: "INT 10h — Video BIOS", syntax: "AH=00h, AL=mode", desc: "Set video mode (03h = 80x25 text, 13h = 320x200 graphics).", flags: "BIOS" },
    { cat: "interrupts", group: "INT 10h — Video BIOS", syntax: "AH=02h, DH=row, DL=col", desc: "Set text cursor position.", flags: "BIOS" },
    { cat: "interrupts", group: "INT 10h — Video BIOS", syntax: "AH=06h, AL=lines, BH=attr", desc: "Scroll screen up (AL=0 clears entire screen).", flags: "BIOS" },
    { cat: "interrupts", group: "INT 10h — Video BIOS", syntax: "AH=09h, AL=ch, BL=attr, CX=n", desc: "Write character with color attribute CX times.", flags: "BIOS" },
    { cat: "interrupts", group: "INT 10h — Video BIOS", syntax: "AH=0Ch, CX=x, DX=y, AL=color", desc: "Write pixel in VGA Mode 13h (320x200).", flags: "BIOS" },
    { cat: "interrupts", group: "INT 10h — Video BIOS", syntax: "AH=0Eh, AL=ch", desc: "Teletype character output at cursor.", flags: "BIOS" },

    { cat: "interrupts", group: "INT 16h — Keyboard BIOS", syntax: "AH=00h", desc: "Wait and read keystroke -> AL=ASCII, AH=scancode.", flags: "BIOS" },
    { cat: "interrupts", group: "INT 16h — Keyboard BIOS", syntax: "AH=01h", desc: "Check keyboard buffer (ZF=1 if empty, ZF=0 if key ready).", flags: "ZF" },

    { cat: "interrupts", group: "INT 21h — DOS Services", syntax: "AH=01h / 08h", desc: "Read char from keyboard (01h echoes, 08h silent) -> AL.", flags: "DOS" },
    { cat: "interrupts", group: "INT 21h — DOS Services", syntax: "AH=02h, DL=ch", desc: "Write single ASCII character to console.", flags: "DOS" },
    { cat: "interrupts", group: "INT 21h — DOS Services", syntax: "AH=09h, DS:DX=ptr", desc: "Print '$'-terminated string at DS:DX.", flags: "DOS" },
    { cat: "interrupts", group: "INT 21h — DOS Services", syntax: "AH=0Ah, DS:DX=buf", desc: "Buffered line input (buf[0]=max, buf[1]=len, buf[2..]=text).", flags: "DOS" },
    { cat: "interrupts", group: "INT 21h — DOS Services", syntax: "AH=2Ah / 2Ch", desc: "Get system date (CX:DH:DL) / time (CH:CL:DH:DL).", flags: "DOS" },
    { cat: "interrupts", group: "INT 21h — DOS Services", syntax: "AH=4Ch, AL=code", desc: "Terminate program cleanly with exit code in AL.", flags: "DOS" },

    // I/O Ports
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "OUT 04h, AL", desc: "8-Bit LED Bar (bits D7..D0 control LEDs).", flags: "Output" },
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "IN AL, 05h", desc: "8-Bit DIP Switch Bank (interactive toggles).", flags: "Input" },
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "OUT 06h, AL", desc: "Traffic Light Controller (bits 0–2 NS R/Y/G, 3–5 EW R/Y/G).", flags: "Output" },
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "OUT 07h, AL", desc: "4-Phase Stepper Motor coils A..D (bits 0–3).", flags: "Output" },
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "OUT 08h / 09h, AL", desc: "16x2 Character LCD (08h=cmd: 01h clr, 80h row0, C0h row1; 09h=char).", flags: "Output" },
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "OUT 10h–13h, AL", desc: "4-Digit 7-Segment Display raw segment bits (a..g = bits 0..6).", flags: "Output" },
    { cat: "ports", group: "Virtual Hardware Ports", syntax: "OUT 14h / 15h, AL", desc: "7-Segment auto-format helpers (14h=hex byte, 15h=decimal 0..255).", flags: "Output" },

    // Addressing Modes
    { cat: "addressing", group: "8086 Addressing Modes", syntax: "MOV AX, BX", desc: "Register addressing — fastest, no memory access.", flags: "N/A" },
    { cat: "addressing", group: "8086 Addressing Modes", syntax: "MOV AX, 1234h", desc: "Immediate addressing — constant encoded in instruction.", flags: "N/A" },
    { cat: "addressing", group: "8086 Addressing Modes", syntax: "MOV AX, [0200h]", desc: "Direct memory addressing (default segment DS).", flags: "DS" },
    { cat: "addressing", group: "8086 Addressing Modes", syntax: "MOV AL, [BX]", desc: "Register indirect using BX, SI, DI (DS) or BP (SS).", flags: "DS / SS" },
    { cat: "addressing", group: "8086 Addressing Modes", syntax: "MOV AX, [BX+SI+4]", desc: "Based-indexed with displacement.", flags: "DS / SS" },
    { cat: "addressing", group: "8086 Addressing Modes", syntax: "MOV ES:[DI], AL", desc: "Explicit segment override prefix (ES, CS, SS, DS).", flags: "Override" }
  ];
})(window);
