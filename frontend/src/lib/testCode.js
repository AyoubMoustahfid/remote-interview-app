export const testCode = (code, problemData, functionInfo) => {
    const wrappedCode = `
        ${code}

        function extractValuesAfterEquals(inputStr) {
            if (!inputStr || typeof inputStr !== 'string') {
                return [];
            }
            
            inputStr = inputStr.trim();
            const values = [];
            
            // Regex to match anything after "=" until next comma or end of string
            // This handles: key = value, key = [array], key = 'string', etc.
            const regex = /[^=]+=\\s*(\\[[^\\]]*\\]|\\{[^}]*\\}|\"[^\"]*\"|'[^']*'|[^,]+)/g;
            
            let match;
            while ((match = regex.exec(inputStr)) !== null) {
                let value = match[1].trim();
                
                // Try to parse array or object
                if ((value.startsWith('[') && value.endsWith(']')) || 
                    (value.startsWith('{') && value.endsWith('}'))) {
                    try {
                        value = JSON.parse(value);
                    } catch (e) {
                        // If JSON parsing fails, try to parse array manually
                        if (value.startsWith('[') && value.endsWith(']')) {
                            const arrContent = value.substring(1, value.length - 1);
                            if (arrContent.trim() === '') {
                                value = [];
                            } else {
                                value = arrContent.split(',').map(item => {
                                    item = item.trim();
                                    // Try to parse numbers
                                    if (!isNaN(item) && item !== '') {
                                        return item.includes('.') ? parseFloat(item) : parseInt(item, 10);
                                    }
                                    // Handle quoted strings
                                    if ((item.startsWith('"') && item.endsWith('"')) || 
                                        (item.startsWith("'") && item.endsWith("'"))) {
                                        return item.substring(1, item.length - 1);
                                    }
                                    // Handle special values
                                    if (item.toLowerCase() === 'true') return true;
                                    if (item.toLowerCase() === 'false') return false;
                                    if (item.toLowerCase() === 'null') return null;
                                    if (item.toLowerCase() === 'undefined') return undefined;
                                    return item;
                                });
                            }
                        }
                    }
                }
                // Handle quoted strings
                else if ((value.startsWith('"') && value.endsWith('"')) || 
                        (value.startsWith("'") && value.endsWith("'"))) {
                    value = value.substring(1, value.length - 1);
                }
                // Handle numbers
                else if (!isNaN(value) && value.trim() !== '') {
                    value = value.includes('.') ? parseFloat(value) : parseInt(value, 10);
                }
                // Handle booleans and special values
                else if (value.toLowerCase() === 'true') {
                    value = true;
                } else if (value.toLowerCase() === 'false') {
                    value = false;
                } else if (value.toLowerCase() === 'null') {
                    value = null;
                } else if (value.toLowerCase() === 'undefined') {
                    value = undefined;
                }
                
                values.push(value);
            }
            
            return values;
        }

        // Enhanced input parser that extracts all values from various formats
        function parseInput(inputStr) {
    if (!inputStr || typeof inputStr !== 'string') {
        return { input: inputStr };
    }
    
    inputStr = inputStr.trim();
    
    // First, try to extract values using extractValuesAfterEquals
    const extractedValues = extractValuesAfterEquals(inputStr);
    
    // If we extracted values successfully, use them
    if (extractedValues.length > 0) {
        // Also check for tree arrays if arrayToTree exists
        const processedValues = [];
        const kvPairs = {};
        
        // We need to extract keys too for tree detection
        const kvRegex = /([\\w\\d]+)\\s*=\\s*(\\[[^\\]]*\\]|\\{[^}]*\\}|\"[^\"]*\"|'[^']*'|[^,\\[\\]]+)/g;
        let match;
        let keyIndex = 0;
        
        while ((match = kvRegex.exec(inputStr)) !== null) {
            const key = match[1].trim();
            const value = extractedValues[keyIndex];
            
            // Check if this might be a tree array
            if (Array.isArray(value) && value.length > 0 && typeof arrayToTree !== 'undefined') {
                const hasNullValues = value.some(item => item === null);
                const keySuggestsTree = key.toLowerCase().includes('root') || 
                                       key.toLowerCase().includes('tree') ||
                                       key.toLowerCase().includes('node');
                
                // Convert to tree if it looks like a tree
                if ((keySuggestsTree || hasNullValues) && !value.every(item => typeof item === 'number')) {
                    const tree = arrayToTree(value);
                    kvPairs[key] = tree;
                    processedValues.push(tree);
                    keyIndex++;
                    continue;
                }
            }
            
            kvPairs[key] = value;
            processedValues.push(value);
            keyIndex++;
        }
        
        // If we couldn't extract keys, just use the values
        if (Object.keys(kvPairs).length === 0) {
            return {
                _values: extractedValues,
                _raw: inputStr,
                _extractedFromEquals: true
            };
        }
        
        return {
            ...kvPairs,
            _values: processedValues,
            _raw: inputStr,
            _hasKeyValuePairs: true,
            _extractedFromEquals: true
        };
    }
    
    // Fallback to original parsing if extractValuesAfterEquals didn't work
    
    // 1. Try to parse as JSON first (if it's a complete JSON)
    try {
        if ((inputStr.startsWith('[') && inputStr.endsWith(']')) || 
            (inputStr.startsWith('{') && inputStr.endsWith('}'))) {
            const parsed = JSON.parse(inputStr);
            
            // Check if this might be a tree array
            if (Array.isArray(parsed) && parsed.length > 0 && typeof arrayToTree !== 'undefined') {
                const hasNullValues = parsed.some(item => item === null);
                const inputSuggestsTree = inputStr.toLowerCase().includes('root') || 
                                        inputStr.toLowerCase().includes('tree');
                
                if ((inputSuggestsTree || hasNullValues) && !parsed.every(item => typeof item === 'number')) {
                    const tree = arrayToTree(parsed);
                    return { 
                        _values: [tree], 
                        _raw: inputStr,
                        _treeInput: true,
                        _treeArray: parsed 
                    };
                }
            }
            
            return { _values: Array.isArray(parsed) ? parsed : [parsed], _raw: inputStr };
        }
    } catch (e) {
        // Continue with other parsing methods
    }
    
    // 2. Try to extract standalone arrays
    const arrayRegex = /\\[[^\\]]*\\]/g;
    const arrayMatches = inputStr.match(arrayRegex);
    
    if (arrayMatches && arrayMatches.length > 0) {
        const arrays = [];
        
        for (const arrayMatch of arrayMatches) {
            try {
                const arr = JSON.parse(arrayMatch);
                
                // Check if this might be a tree array
                if (Array.isArray(arr) && arr.length > 0 && typeof arrayToTree !== 'undefined') {
                    const hasNullValues = arr.some(item => item === null);
                    const inputSuggestsTree = inputStr.toLowerCase().includes('root') || 
                                            inputStr.toLowerCase().includes('tree');
                    
                    if ((inputSuggestsTree || hasNullValues) && !arr.every(item => typeof item === 'number')) {
                        const tree = arrayToTree(arr);
                        arrays.push(tree);
                        continue;
                    }
                }
                arrays.push(arr);
            } catch (e) {
                // Parse manually if JSON fails
                try {
                    const arrContent = arrayMatch.substring(1, arrayMatch.length - 1);
                    if (arrContent.trim() === '') {
                        arrays.push([]);
                    } else {
                        const items = arrContent.split(',').map(item => {
                            item = item.trim();
                            if (!isNaN(item) && item !== '') {
                                return item.includes('.') ? parseFloat(item) : parseInt(item, 10);
                            } else if (item === 'null') {
                                return null;
                            } else if (item === 'true') {
                                return true;
                            } else if (item === 'false') {
                                return false;
                            } else if ((item.startsWith('"') && item.endsWith('"')) || 
                                      (item.startsWith("'") && item.endsWith("'"))) {
                                return item.substring(1, item.length - 1);
                            }
                            return item;
                        });
                        arrays.push(items);
                    }
                } catch (err) {
                    arrays.push(arrayMatch);
                }
            }
        }
        
        if (arrays.length === 1) {
            return { 
                _values: arrays, 
                _raw: inputStr,
                _arrayInput: true 
            };
        } else {
            return { 
                _values: arrays, 
                _raw: inputStr,
                _multipleArrays: true 
            };
        }
    }
    
    // 3. Parse comma-separated values
    const tokens = [];
    let currentToken = '';
    let inQuotes = false;
    let quoteChar = '';
    
    for (let i = 0; i < inputStr.length; i++) {
        const char = inputStr[i];
        
        if ((char === '"' || char === "'") && !inQuotes) {
            inQuotes = true;
            quoteChar = char;
            currentToken += char;
        } else if (char === quoteChar && inQuotes) {
            inQuotes = false;
            currentToken += char;
        } else if (char === ',' && !inQuotes) {
            tokens.push(currentToken.trim());
            currentToken = '';
        } else {
            currentToken += char;
        }
    }
    
    if (currentToken.trim()) {
        tokens.push(currentToken.trim());
    }
    
    const parsedValues = [];
    for (let token of tokens) {
        if (!token) continue;
        
        let parsedValue = token;
        
        // Try to parse numbers
        if (!isNaN(token) && token.trim() !== '') {
            parsedValue = token.includes('.') ? parseFloat(token) : parseInt(token, 10);
        }
        // Handle booleans and special values
        else if (token.toLowerCase() === 'true') {
            parsedValue = true;
        } else if (token.toLowerCase() === 'false') {
            parsedValue = false;
        } else if (token.toLowerCase() === 'null') {
            parsedValue = null;
        } else if (token.toLowerCase() === 'undefined') {
            parsedValue = undefined;
        }
        // Remove quotes from strings
        else if ((token.startsWith('"') && token.endsWith('"')) || 
                (token.startsWith("'") && token.endsWith("'"))) {
            parsedValue = token.substring(1, token.length - 1);
        }
        
        parsedValues.push(parsedValue);
    }
    
    // If we parsed any values, return them
    if (parsedValues.length > 0) {
        return { 
            _values: parsedValues, 
            _raw: inputStr,
            _parsedFromString: true 
        };
    }
    
    // 4. Extract individual numbers if present
    const numberRegex = /-?\\d+(\\.\\d+)?/g;
    const numberMatches = inputStr.match(numberRegex);
    if (numberMatches && numberMatches.length > 0) {
        const numbers = numberMatches.map(n => n.includes('.') ? parseFloat(n) : parseInt(n, 10));
        return { 
            _values: numbers, 
            _raw: inputStr,
            _numbersOnly: true 
        };
    }
    
    // 5. Default: return the original string as a single value
    return { 
        _values: [inputStr], 
        _raw: inputStr 
    };
}

        // Enhanced input parser that extracts parameters based on function signature
        function parseInputForFunction(inputStr, paramCount) {
            const parsed = parseInput(inputStr);
            
            // Use the extracted values
            if (parsed._values && parsed._values.length > 0) {
                // If we have enough values, return them
                if (parsed._values.length >= paramCount) {
                    return parsed._values.slice(0, paramCount);
                }
                // If we have fewer values than parameters, pad with null
                else {
                    const params = [...parsed._values];
                    while (params.length < paramCount) {
                        params.push(null);
                    }
                    return params;
                }
            }
            
            // Fallback: return array of nulls
            return Array(paramCount).fill(null);
        }

        // Helper function to execute functions dynamically
        function executeFunction(fn, params) {
            // Get the expected number of parameters from function definition
            const expectedLength = fn.length;
            
            if (params.length <= expectedLength) {
                // Use spread operator for simplicity
                return fn(...params);
            } else {
                // If more parameters than expected, take only the expected number
                return fn(...params.slice(0, expectedLength));
            }
        }

        function runTests() {
            const tests = ${JSON.stringify(problemData)};
            const results = [];
            
            for (const test of tests) {
                try {
                    // FIX: Use parameter count of 1 for isValidBST, regardless of what was extracted
                    const functionParams = parseInputForFunction(test.input, ${functionInfo.paramCount});
                    // console.log("Parameter count being used: 1");
                    
                    // Log parsed parameters for debugging
                    //console.log(\`Parsed params for "\${test.input}": \${JSON.stringify(functionParams)}\`);
                    
                    // Get the function reference
                    const targetFunction = ${functionInfo.name};
                    
                    // Call the function with parsed parameters
                    const result = executeFunction(targetFunction, functionParams);
                    const resultStr = JSON.stringify(result);
                    const expectedStr = typeof test.output === 'string' ? test.output : JSON.stringify(test.output);
                    
                    // Special comparison for arrays with same elements in different order
                    let passed = false;
                    if (resultStr === expectedStr) {
                        passed = true;
                    } else {
                        // Try to parse both as arrays and compare sorted versions
                        try {
                            const resultObj = JSON.parse(resultStr);
                            const expectedObj = JSON.parse(expectedStr);
                            
                            if (Array.isArray(resultObj) && Array.isArray(expectedObj)) {
                                // For problems where order doesn't matter (like two-sum indices)
                                const sortedResult = JSON.stringify([...resultObj].sort((a, b) => a - b));
                                const sortedExpected = JSON.stringify([...expectedObj].sort((a, b) => a - b));
                                passed = sortedResult === sortedExpected;
                            }
                        } catch (e) {
                            passed = false;
                        }
                    }
                    
                    results.push({
                        input: test.input,
                        output: resultStr,
                        expected: expectedStr,
                        passed: passed,
                        explanation: test.explanation
                    });
                    
                    console.log(\`Test: \${test.input}\`);
                    console.log(\`Result: \${resultStr}\`);
                    console.log(\`Expected: \${expectedStr}\`);
                    console.log(\`Status: \${passed ? 'PASSED' : 'FAILED'}\`);
                    console.log(\`Explanation: \${test.explanation}\n\`);
                    
                } catch (err) {
                    console.log(\`WRAPPED_ERROR: \${err.message} in test: \${test.input}\`);
                    console.log(\`Stack: \${err.stack}\`);
                    results.push({
                        input: test.input,
                        error: err.message,
                        passed: false
                    });
                }
            }
            
            // Return summary
            const passedCount = results.filter(r => r.passed).length;
            const totalCount = results.length;
            
            console.log(\`\n=== SUMMARY ===\`);
            console.log(\`Passed: \${passedCount}/\${totalCount}\`);
            
            return results;
        }

        // Execute tests
        runTests();
    `;

    return wrappedCode
}